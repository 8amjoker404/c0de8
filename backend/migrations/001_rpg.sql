CREATE TABLE IF NOT EXISTS rpg_games (
  id CHAR(36) PRIMARY KEY,
  intro TEXT NOT NULL,
  hp INT UNSIGNED NOT NULL,
  mp INT UNSIGNED NOT NULL,
  bossHp INT UNSIGNED NOT NULL,
  skill VARCHAR(24),
  status ENUM('choosing', 'fighting', 'victory', 'death') NOT NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rpg_turns (
  gameId CHAR(36) NOT NULL,
  number INT UNSIGNED NOT NULL,
  playerText TEXT NOT NULL,
  result JSON NOT NULL,
  narration TEXT NOT NULL,
  PRIMARY KEY (gameId, number),
  FOREIGN KEY (gameId) REFERENCES rpg_games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
