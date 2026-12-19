import datetime as dt
import unittest
from daily import needed, INITIAL


class Catchup(unittest.TestCase):
    def test_berlin(self):
        for month, hour in ((1, 23), (7, 22)):
            now = dt.datetime.fromisoformat(f"2026-{month:02}-19T06:00:00+00:00")
            last = {"completed": f"2026-{month:02}-18T{hour}:00:00+00:00"}
            for event in ("schedule", "catchup"):
                self.assertFalse(needed(event, last, now))
                self.assertTrue(needed(event, dict(last, retry=True), now))
                self.assertTrue(needed(event, last, now + dt.timedelta(days=1)))
            self.assertTrue(needed("workflow_dispatch", last, now))

    def test_missing(self):
        for last in (None, INITIAL):
            with self.assertRaises(ValueError):
                needed("catchup", last, dt.datetime.now(dt.timezone.utc))
