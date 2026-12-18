PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, imported TEXT NOT NULL, label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS blobs(sha TEXT PRIMARY KEY, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS files(run INTEGER REFERENCES runs, name TEXT, sha TEXT REFERENCES blobs, PRIMARY KEY(run,name));
CREATE TABLE IF NOT EXISTS municipalities(ags TEXT PRIMARY KEY CHECK(length(ags)=8 AND ags GLOB '08116[0-9][0-9][0-9]'), name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS entities(
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, ags TEXT REFERENCES municipalities, origin TEXT NOT NULL,
 external_key TEXT NOT NULL, quality TEXT NOT NULL, first_seen INTEGER REFERENCES runs,
 last_seen INTEGER REFERENCES runs, UNIQUE(kind,origin,external_key));
CREATE TABLE IF NOT EXISTS revisions(
 entity TEXT REFERENCES entities, since INTEGER REFERENCES runs, sha TEXT NOT NULL,
 payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(entity,since));
CREATE TABLE IF NOT EXISTS links(
 run INTEGER REFERENCES runs, child TEXT REFERENCES entities, relation TEXT NOT NULL,
 parent TEXT REFERENCES entities, PRIMARY KEY(run,child,relation,parent));
CREATE INDEX IF NOT EXISTS reverse_link ON links(run,parent,relation);
CREATE TABLE IF NOT EXISTS findings(run INTEGER REFERENCES runs, reason TEXT, location TEXT);
CREATE VIEW IF NOT EXISTS current_data AS
 SELECT e.*,r.payload FROM entities e JOIN revisions r ON r.entity=e.id
 WHERE e.last_seen=(SELECT max(id) FROM runs) AND
 r.since=(SELECT max(since) FROM revisions WHERE entity=e.id);
CREATE VIEW IF NOT EXISTS budget_values AS SELECT id,ags,payload->>'$.year' year,
 payload->>'$.code' product,payload->>'$.euros' euros,payload->>'$.page' page,
 payload->>'$.url' url FROM current_data WHERE kind='amount';
CREATE VIEW IF NOT EXISTS agenda_items AS SELECT id,ags,quality,payload->>'$.ref' ref,
 payload->>'$.title' title,payload->>'$.url' url,payload->>'$.date' date FROM current_data WHERE kind='agenda';
CREATE VIEW IF NOT EXISTS documents AS SELECT id,ags,payload->>'$.url' url,
 payload->>'$.pages' pages,payload->>'$.year' year FROM current_data WHERE kind='document';
PRAGMA user_version=110;
CREATE VIEW IF NOT EXISTS case_steps AS SELECT p.id AS case_id,p.ags,s.id AS step_id,
 s.payload->>'$.date' date,s.payload->>'$.title' title,s.payload->>'$.detail[3]' role,
 s.payload->>'$.detail[4]' result FROM current_data p
 JOIN links l ON l.parent=p.id AND l.relation='case' AND l.run=p.last_seen
 JOIN current_data s ON s.id=l.child;
CREATE VIEW IF NOT EXISTS document_agenda AS SELECT d.id AS document_id,
 b.parent AS agenda_id,b.relation AS evidence FROM documents d JOIN links a
 ON a.child=d.id AND a.relation='reference' AND a.run=(SELECT max(id) FROM runs)
 JOIN links b ON b.child=a.parent AND b.run=a.run AND b.relation IN ('agenda','shared_pdf');
