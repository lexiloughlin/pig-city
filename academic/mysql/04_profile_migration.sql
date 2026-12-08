-- Adds the profile features (avatar + sign-in history) to a pig_city database that was loaded BEFORE they existed.
-- A fresh load of 01_schema.sql already includes all of this, so only run this file on an existing database:
--   mysql -u root pig_city < academic/mysql/04_profile_migration.sql
ALTER TABLE players
  ADD COLUMN avatar_key ENUM('pip','bun','mouse','hedgehog','fox','bear','panda','chick') NOT NULL DEFAULT 'pip'
    COMMENT 'Which guinea-pig-friendly avatar the player picked on the profile page.' AFTER role,
  ADD COLUMN avatar_color CHAR(7) NOT NULL DEFAULT '#F7C6D3'
    COMMENT 'Avatar background color as a #RRGGBB hex code.' AFTER avatar_key,
  ADD CONSTRAINT ck_players_avatar_color CHECK (avatar_color REGEXP '^#[0-9A-Fa-f]{6}$');

CREATE TABLE IF NOT EXISTS player_sign_ins (
  sign_in_id     INT AUTO_INCREMENT PRIMARY KEY,
  player_id      INT NOT NULL,
  signed_in_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_signins_player FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE INDEX ix_signins_player ON player_sign_ins(player_id, signed_in_at);
