# Production Infrastructure (`infra/`)

- **Self-Hosted Home Server Stack (`infra/home-server/`)**: Hardened Docker Compose + `cloudflared` + Ubuntu setup script serving `https://dungeoncrawl2d.austinwasinger.com` and `wss://ws-dungeoncrawl2d.austinwasinger.com/ws` (see [`docs/HOME-SERVER-DEPLOYMENT.md`](../docs/HOME-SERVER-DEPLOYMENT.md) and [`.github/workflows/publish-ghcr.yml`](../.github/workflows/publish-ghcr.yml)).
- **Legacy AWS Terraform Stack (`infra/*.tf`)**: Historical S3 + CloudFront + ACM + GitHub OIDC Terraform definitions retained for reference after decommissioning AWS and Fly.io (see [`docs/FLY-DEPLOYMENT.md`](../docs/FLY-DEPLOYMENT.md)).

## Validation & Manual Publish
Requires Terraform `>= 1.10` and an authenticated AWS CLI profile:

```powershell
Set-Location infra
terraform init -reconfigure
terraform validate
terraform plan -out=tfplan
```
