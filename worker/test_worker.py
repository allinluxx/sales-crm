"""Checks the search loop's limits with a stand-in CRM and engine. No network, no cost."""
import unittest

import leads_worker as w


class FakeCrm:
    def __init__(self, stop_after=None):
        self.found, self.seen, self.reports, self.stop_after = 0, set(), [], stop_after

    def call(self, **body):
        self.reports.append(body)
        for lead in body["leads"]:
            if lead not in self.seen:
                self.seen.add(lead)
                self.found += 1
        return {"found": self.found, "stop": self.stop_after is not None and len(self.reports) >= self.stop_after}


class FakeEngine:
    def __init__(self, existing=0, per_batch=1, companies=100, broken=False):
        self.made, self.per_batch = list(range(existing)), per_batch
        self.companies, self.broken, self.paid = companies, broken, 0

    def stage(self, name, limit, segment):
        if name == "prefilter":
            return {}
        if self.broken:
            raise w.Failed("website: missing key")
        if name == "website":
            done = min(limit, self.companies)
            self.companies -= done
            self.paid += done
            return {"processed": done}
        if name == "personalise":
            self.made += [len(self.made) + i for i in range(self.per_batch)]
        return {}

    def leads(self, segment):
        return self.made


def go(engine, wanted=3, max_checked=50, crm=None):
    crm = crm or FakeCrm()
    w.carry_out({"id": "r", "wanted": wanted, "max_checked": max_checked, "segment": "agency", "checked": 0}, crm, engine)
    return crm.reports[-1]


class Search(unittest.TestCase):
    def test_existing_leads_cost_nothing(self):
        engine = FakeEngine(existing=3)
        self.assertEqual(go(engine)["status"], "done")
        self.assertEqual(engine.paid, 0)

    def test_stops_at_the_number_wanted(self):
        engine = FakeEngine(per_batch=2)
        self.assertEqual(go(engine)["status"], "done")
        self.assertEqual(engine.paid, 10)

    def test_never_checks_more_than_the_limit(self):
        engine = FakeEngine(per_batch=0)
        last = go(engine, max_checked=12)
        self.assertEqual((engine.paid, last["checked"]), (12, 12))
        self.assertIn("limit", last["message"])

    def test_ends_when_the_list_runs_out(self):
        self.assertIn("No more", go(FakeEngine(per_batch=0, companies=7))["message"])

    def test_stop_button(self):
        engine = FakeEngine()
        self.assertEqual(go(engine, crm=FakeCrm(stop_after=1))["status"], "stopped")
        self.assertEqual(engine.paid, 0)

    def test_problems_are_reported(self):
        last = go(FakeEngine(broken=True))
        self.assertEqual((last["status"], last["message"]), ("failed", "website: missing key"))


if __name__ == "__main__":
    unittest.main()
