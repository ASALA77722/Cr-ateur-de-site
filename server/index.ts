import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import { backupRemoteState, restoreRemoteState, startRemoteBackups } from './services/remoteBackupService';

async function bootstrap() {
  // Restore remote snapshots before the SQLite module opens its local file.
  const restoreStatus = await restoreRemoteState();
  console.info(`[Backup] Restore Supabase: ${restoreStatus}.`);

  const [{ attachUser, hashPassword, verifyPassword }, database, { adminRouter }, { authRouter }, { clientRouter }, publicRoutes, { verifyStripeWebhookSignature }] = await Promise.all([
    import('./auth'),
    import('./db/database'),
    import('./routes/adminRoutes'),
    import('./routes/authRoutes'),
    import('./routes/clientRoutes'),
    import('./routes/publicRoutes'),
    import('./services/stripeService'),
  ]);
  const { db, initDatabase, logUserActivity } = database;
  const { publicRouter, UPLOADS_DIR } = publicRoutes;
  initDatabase();

  // Render environment is the only authority for the owner password; it survives disk resets.
  const ownerEmail = (process.env.ADMIN_EMAIL || 'greg.0110@icloud.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (adminPassword.length >= 12) {
    const owner = db.prepare(`SELECT id, password_hash FROM users WHERE email = ?`).get(ownerEmail) as
      | { id: number; password_hash: string } | undefined;
    if (owner) {
      if (!verifyPassword(adminPassword, owner.password_hash)) {
        db.prepare(`UPDATE users SET password_hash = ?, role = 'admin' WHERE id = ?`).run(hashPassword(adminPassword), owner.id);
        db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(owner.id);
      } else {
        db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(owner.id);
      }
    } else {
      db.prepare(`INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
        VALUES (?, ?, 'Administrateur Principal', 'Direction Plateforme', '', 'admin', ?)`).run(ownerEmail, hashPassword(adminPassword), new Date().toISOString());
    }
  } else {
    // A missing/weak environment password must not leave old privileged sessions usable.
    db.prepare(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role = 'admin')`).run();
  }

  const stopRemoteBackups = startRemoteBackups(db);
  const app = express();
  app.set('trust proxy', 1);

  // Stripe Webhook endpoint (requires raw body before express.json)
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      try {
        const sig = req.headers['stripe-signature'];
        const event = verifyStripeWebhookSignature(
          req.body as Buffer,
          Array.isArray(sig) ? sig[0] : sig
        );

        if (event.type === 'checkout.session.completed') {
          const dataObj = (event.data as { object?: Record<string, unknown> })?.object;
          const metadata = (dataObj?.metadata as Record<string, string> | undefined) || {};
          const orderId = Number(metadata.order_id || dataObj?.client_reference_id || 0);
          const isPaidCheckout = dataObj?.object === 'checkout.session'
            && dataObj?.mode === 'payment'
            && dataObj?.status === 'complete'
            && dataObj?.payment_status === 'paid'
            && dataObj?.currency === 'eur'
            && Number.isSafeInteger(dataObj?.amount_total);

          if (orderId > 0 && isPaidCheckout) {
            const order = db
              .prepare(`SELECT id, reference, user_id, amount, payment_status, stripe_session_id FROM orders WHERE id = ?`)
              .get(orderId) as { id: number; reference: string; user_id: number; amount: number; payment_status: string; stripe_session_id: string | null } | undefined;

            if (order && order.stripe_session_id === dataObj!.id && Math.round(Number(order.amount) * 100) === dataObj!.amount_total) {
              const updated = db.prepare(
                `UPDATE orders SET payment_status = 'paid', order_status = CASE WHEN order_status = 'awaiting_kickoff' THEN 'discovery' ELSE order_status END, updated_at = ? WHERE id = ? AND payment_status != 'paid'`
              ).run(new Date().toISOString(), order.id);

              if (Number(updated.changes) > 0) {
                db.prepare(
                  `UPDATE demo_sites SET status = 'permanent', updated_at = ? WHERE order_id = ?`
                ).run(new Date().toISOString(), order.id);

                logUserActivity(
                  order.user_id,
                  'payment_confirmed',
                  `Paiement Stripe confirmé pour la commande ${order.reference}`,
                  'Votre projet entre officiellement en phase de cadrage.',
                  order.reference
                );
              }
            } else {
              console.error(`[Stripe] Paiement reçu, mais commande/montant non concordant (commande ${orderId}).`);
            }
          }
        }

        res.json({ received: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur webhook Stripe.',
        });
      }
    }
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use(attachUser);

  // Files use unguessable bearer URLs for pre-account configurator uploads and owner checks
  // after attachment to a saved configuration/order. Never expose the upload directory as a listing/static tree.
  const serveUploadedFile: express.RequestHandler = (req, res) => {
    const fileName = req.params.fileName || '';
    if (!/^\d+-[a-f0-9]{16}\.(png|jpe?g|webp|svg|gif|pdf|docx?|txt|md|csv|zip)$/i.test(fileName)) {
      res.status(404).end();
      return;
    }
    const filePath = path.join(UPLOADS_DIR, fileName);
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.status(404).end();
      return;
    }

    const record = db.prepare(`SELECT access_token_hash, created_at FROM uploaded_files WHERE file_name = ?`)
      .get(fileName) as { access_token_hash: string; created_at: string } | undefined;
    const suppliedToken = typeof req.query.token === 'string' ? req.query.token : '';
    let hasBearerAccess = false;
    if (record && /^[a-f0-9]{64}$/i.test(suppliedToken)) {
      const stored = Buffer.from(record.access_token_hash, 'hex');
      const supplied = crypto.createHash('sha256').update(suppliedToken).digest();
      const tokenFresh = Date.now() - Date.parse(record.created_at) <= 7 * 24 * 60 * 60 * 1000;
      hasBearerAccess = tokenFresh && stored.length === supplied.length && crypto.timingSafeEqual(stored, supplied);
    }

    const marker = '"fileName":"' + fileName + '"';
    let hasOwnerAccess = false;
    if (req.user) {
      const owned = db.prepare(`SELECT 1 FROM configurations WHERE user_id = ? AND data_json LIKE ?
        UNION ALL SELECT 1 FROM quotes WHERE user_id = ? AND config_snapshot_json LIKE ?
        UNION ALL SELECT 1 FROM orders WHERE user_id = ? AND config_snapshot_json LIKE ? LIMIT 1`)
        .get(req.user.id, `%${marker}%`, req.user.id, `%${marker}%`, req.user.id, `%${marker}%`);
      hasOwnerAccess = Boolean(owned);
    }
    const now = new Date().toISOString();
    const publicDemo = db.prepare(`SELECT 1 FROM demo_sites WHERE config_json LIKE ?
      AND (status = 'permanent' OR (status = 'active' AND expires_at > ?)) LIMIT 1`)
      .get(`%${marker}%`, now);
    if (!hasBearerAccess && !hasOwnerAccess && !publicDemo) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(fileName).toLowerCase();
    const inlineRaster = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `${inlineRaster ? 'inline' : 'attachment'}; filename=\"${fileName}\"`);
    res.type(ext);
    res.sendFile(filePath);
  };
  app.get(['/api/files/:fileName', '/uploads/:fileName'], serveUploadedFile);

  // API routes
  app.use('/api', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/client', clientRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Point d’accès API introuvable.' });
  });

  const httpServer = http.createServer(app);
  httpServer.on('close', stopRemoteBackups);
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    stopRemoteBackups();
    const forcedExit = setTimeout(() => process.exit(1), 25_000);
    forcedExit.unref();
    httpServer.close(async () => {
      try {
        await backupRemoteState(db);
        console.info('[Backup] Snapshot final tenté avant arrêt.');
      } catch (error) {
        console.error('[Backup] Snapshot final échoué :', error);
      } finally {
        db.close();
        clearTimeout(forcedExit);
        process.exit(0);
      }
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Build de production introuvable. Exécutez npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[Atelier Vecteur] Plateforme démarrée sur http://0.0.0.0:${port} (${isProd ? 'production' : 'development'})`);
  });
}

bootstrap().catch((err) => {
  console.error('Erreur critique au démarrage du serveur:', err);
  process.exit(1);
});
