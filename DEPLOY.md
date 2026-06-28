# PayFlow – Deployment Runbook

This document details the steps for releasing updates to a single Linux VM, running migrations safely, rolling back releases, managing processes, and achieving zero-downtime.

---

## 1. Deployment Steps (Single Linux VM)

We assume the target VM uses Docker and Docker Compose. To deploy a new version:

1. **Pull the latest code** on the server:
   ```bash
   git pull origin main
   ```
2. **Build the production containers**:
   ```bash
   docker compose build --no-cache
   ```
3. **Re-create and restart the service containers** in detached mode:
   ```bash
   docker compose up -d
   ```
4. **Clean up old unused images** to preserve disk space:
   ```bash
   docker image prune -f
   ```

---

## 2. Database Migration Strategy

To run migrations safely without data loss or application downtime:
* **Automation**: The backend container's entrypoint runs `npx prisma migrate deploy` automatically before launching the Fastify server.
* **Separation**: The migrations are executed *inside* the new container image before traffic is routed to the new code.
* **Backward Compatibility**: Schema migrations must always be backward compatible (e.g., adding nullable columns, creating new tables before removing old ones). Never deploy destructive migrations (like renaming columns) in a single step; use a expand-and-contract phase.

---

## 3. Rollback Procedures

### App Rollback
If a bad release is detected, instantly revert the container images:
1. **Revert Git branch** or checkout the previous stable tag:
   ```bash
   git checkout tags/v1.2.0
   ```
2. **Re-deploy using compose**:
   ```bash
   docker compose up -d --build
   ```

### Migration Rollback
If a schema change must be reverted, we cannot simply run a "down" migration in Prisma (as Prisma Migrate does not support automatic down migrations). Instead:
1. **Create a reverting migration** that restores the previous schema structure (e.g. restoring columns, dropping new tables).
2. **Apply the rollback migration** to the database:
   ```bash
   npx prisma migrate deploy
   ```
3. Alternately, restore from the last automatic PG snapshot:
   ```bash
   pg_restore -U postgres -d payflow backup.dump
   ```

---

## 4. Process Management & Survival Across Reboots

If the application is deployed directly on the VM (without Docker), we use a **systemd service** to manage the process and survive reboots.

### PM2 Process Manager
For Node.js apps, PM2 is highly recommended:
1. **Start the app**:
   ```bash
   pm2 start dist/server.js --name "payflow-backend"
   ```
2. **Configure startup script** to survive reboots:
   ```bash
   pm2 startup
   pm2 save
   ```

### Systemd Configuration
Alternatively, create a service file `/etc/systemd/system/payflow.service`:
```ini
[Unit]
Description=PayFlow Backend Server
After=network.target postgresql.service

[Service]
Type=simple
User=node
WorkingDirectory=/var/www/payflow/apps/backend
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production PORT=3001

[Install]
WantedBy=multi-user.target
```
Enable it:
```bash
sudo systemctl enable payflow
sudo systemctl start payflow
```

---

## 5. Zero-Downtime Deployment Strategy

To achieve zero-downtime, we must move away from a single VM to a **Blue-Green** or **Rolling Update** model using a load balancer (such as Nginx, AWS ALB, or Traefik):
1. **Active/Inactive Clusters**: We spin up the new version (Green) alongside the running version (Blue) on separate ports or servers.
2. **Health Check verification**: We wait for the Green cluster's `/health` endpoint to report `OK` (which also checks DB connectivity).
3. **Route Traffic**: The load balancer dynamically updates its target group config, routing client traffic to the Green cluster.
4. **Scale Down**: Once traffic on the Blue cluster falls to zero, it is safely stopped.
5. **Database constraints**: Schema migrations must be split into two separate deploys: first deploy is database-compatible with both Blue and Green code; second deploy cleans up unused database elements.
