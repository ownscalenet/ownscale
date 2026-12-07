---
title: ownscale.net
weight: 30
---

> [!IMPORTANT]
> ownscale.net is primarily for testing Ownscale. It isn't a regular SaaS
> offering. It is set up for high-availability and to prevent data loss,
> but at the moment we don't afford the responsibility of a SaaS.
> For anything you depend on, [host your
> own]({{< relref "/docs/self-hosting/_index.md" >}}).

[ownscale.net](https://ownscale.net) is a free Ownscale instance for users
to evaluate. New features are first deployed on ownscale.net and the
integration tests are run on it. Backups and alerts are working on
the instance, but there are no quality of service guarantees.
This instance exists only for evaluation purposes; don't rely on it
for anything important.

## Limitations

Users, devices, ACL settings, auth methods are all free to use, however,
features based on user-provided content are limited to prevent abuse.
Current limitations are:
- funnels support up to 10 requests per second
- funnel requests bigger than 32MiB will not get served
- getting TLS certificates for a device, by using `tailscale cert` and
`tailscale serve` is limited to 10 certificates per week

Ownscale avoids collecting data: we don't store passwords, passkeys let you
use the service without an email address, however, some meta-data about your
network is collected. For what ownscale.net stores about you, see
[Privacy]({{< relref "/docs/security.md#privacy" >}}).
