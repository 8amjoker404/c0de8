CREATE TABLE IF NOT EXISTS locations (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS location_objects (
  locationId VARCHAR(40) NOT NULL,
  id VARCHAR(40) NOT NULL,
  name VARCHAR(80) NOT NULL,
  cover BOOLEAN NOT NULL DEFAULT FALSE,
  hp INT UNSIGNED NULL,
  sortOrder INT NOT NULL DEFAULT 0,
  PRIMARY KEY (locationId, id),
  FOREIGN KEY (locationId) REFERENCES locations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO locations (id, name, description) VALUES
  ('warden_chamber', 'The Warden’s chamber', 'Two stone pillars flank the room. A broken chain lies among loose rubble beside a deep crack in the floor.');

INSERT IGNORE INTO location_objects (locationId, id, name, cover, hp, sortOrder) VALUES
  ('warden_chamber', 'pillar_left', 'Left stone pillar', TRUE, 8, 1),
  ('warden_chamber', 'pillar_right', 'Right stone pillar', TRUE, 8, 2),
  ('warden_chamber', 'broken_chain', 'Broken chain', FALSE, NULL, 3),
  ('warden_chamber', 'rubble', 'Loose rubble', FALSE, NULL, 4),
  ('warden_chamber', 'crack', 'Deep crack in the floor', FALSE, NULL, 5)
