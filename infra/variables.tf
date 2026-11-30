variable "aws_region" {
  description = "AWS region for the static frontend bucket and ACM certificate. CloudFront certificates must remain in us-east-1."
  type        = string
  default     = "us-east-1"

  validation {
    condition     = var.aws_region == "us-east-1"
    error_message = "This stack requires us-east-1 so its ACM certificate is valid for CloudFront."
  }
}

variable "aws_profile" {
  description = "Local AWS profile used by Terraform."
  type        = string
  default     = "terraform"
}

variable "domain_name" {
  description = "Public game hostname."
  type        = string
  default     = "dungeoncrawl2d.austinwasinger.com"
}

variable "enable_distribution" {
  description = "Create CloudFront after the ACM validation CNAME has been added at Namecheap."
  type        = bool
  default     = true
}
