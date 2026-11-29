-- Groups the upstream OIDC provider reported at the user's last console
-- login, as a JSON array. Passed on to headscale for its allowed_groups check.
-- +goose Up
ALTER TABLE users ADD COLUMN upstream_groups TEXT NOT NULL DEFAULT '[]';

-- +goose Down
ALTER TABLE users DROP COLUMN upstream_groups;
