# AWS Static Frontend Infrastructure (`infra/`)

Terraform configuration owning the static client CDN stack for `dungeoncrawl2d.austinwasinger.com`:
- **S3 + CloudFront + ACM + GitHub OIDC**: Hosts `packages/client/dist` (`max-age=31536000,immutable` on hashed JS/CSS/WebP assets, `no-cache` on `index.html` and manifest), terminates TLS via ACM, and grants least-privilege deploy credentials to [`.github/workflows/deploy-production.yml`](../.github/workflows/deploy-production.yml).
- **Game Server Endpoint**: Authoritative multiplayer simulation runs on **Fly.io (`dfw`)** at `wss://ws.dungeoncrawl2d.austinwasinger.com/ws` (see [`docs/FLY-DEPLOYMENT.md`](../docs/FLY-DEPLOYMENT.md)).

## Validation & Manual Publish
Requires Terraform `>= 1.10` and an authenticated AWS CLI profile:

```powershell
Set-Location infra
terraform init -reconfigure
terraform validate
terraform plan -out=tfplan
```
