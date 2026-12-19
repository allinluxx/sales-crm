"""Carries out the CRM's "find me N leads" searches using the leads-engine repo, unchanged.

    LEADS_ENGINE_DIR=~/leads-engine CRM_URL=https://... WORKER_TOKEN=... \
        ~/leads-engine/.venv/bin/python worker/leads_worker.py

    python3 worker/leads_worker.py --practice   # made-up leads, no leads-engine, no paid calls

Run one copy only. Python 3.9, standard library only (leads-engine brings its own packages).
"""
import json
import os
import random
import sqlite3
import subprocess
import sys
import time
import urllib.request

STAGES = [("website", "Finding websites"), ("classify", "Reading websites"), ("directors", "Finding directors"),
          ("emails", "Finding email addresses"), ("verify", "Checking email addresses"),
          ("personalise", "Writing opening lines")]
BATCH = 5
# Everything leads-engine records about a company that is worth reading, with the words shown in the CRM.
DETAILS = [("company_number", "Company number"), ("company_category", "Company type"), ("incorporated", "Incorporated"),
           ("accounts_category", "Accounts size"), ("sic_codes", "SIC codes"), ("places_address", "Address"),
           ("postcode", "Postcode"), ("phone", "Phone"), ("website", "Website"), ("subsector", "Subsector"),
           ("frameworks", "Frameworks"), ("framework_lots", "Framework lots"), ("lead_score", "Lead score"),
           ("recommended_plan", "Recommended plan"), ("branch_count", "Branches"), ("consultant_count", "Consultants"),
           ("dm_role", "Decision maker role"), ("dm_basis", "Why this person"), ("backup_first", "Backup director first name"),
           ("backup_last", "Backup director last name"), ("dm2_first", "Second contact first name"),
           ("dm2_last", "Second contact last name"), ("dm2_role", "Second contact role"), ("general_email", "General email"),
           ("email_method", "How the email was found"), ("verify_status", "Email check"),
           ("personalisation", "Suggested opening line"), ("msp_evidence", "Master vendor evidence"),
           ("trust_schools", "Academies"), ("trust_phase_mix", "Phases"), ("trust_region", "Region"),
           ("trust_la", "Local authority"), ("tender_url", "Tender notice"), ("contract_end_date", "Contract ends"),
           ("classify_reason", "Why it counts as education"), ("sources", "Found in")]


class Failed(Exception):
    pass


class Crm:
    def __init__(self, url, token, practice=False):
        self.url, self.token, self.practice = url.rstrip("/") + "/api/worker", token, practice

    def call(self, **body):
        body["practice"] = self.practice
        req = urllib.request.Request(self.url, json.dumps(body).encode(),
                                     {"Authorization": "Bearer " + self.token, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as res:
            return json.load(res)


class LeadsEngine:
    """The real engine: runs leads-engine stages and reads its database."""

    def __init__(self, folder):
        self.folder = os.path.abspath(os.path.expanduser(folder))
        sys.path.insert(0, self.folder)
        from leads.bounces import is_dnc, load_bounces, load_dnc
        from leads.config import DB_PATH
        from leads.util import is_limited_entity
        self.db_path, self.is_dnc, self.limited = DB_PATH, is_dnc, is_limited_entity
        self.load_bounces, self.load_dnc = load_bounces, load_dnc

    def stage(self, name, limit, segment):
        args = [sys.executable, "-m", "leads", name]
        if limit:
            args += ["--limit", str(limit), "--segment", segment]
        done = subprocess.run(args, cwd=self.folder, capture_output=True, text=True)
        if done.returncode != 0:
            raise Failed("%s failed: %s" % (name, (done.stderr.strip().splitlines() or ["no detail"])[-1][:300]))
        result = json.loads(done.stdout.strip().splitlines()[-1])
        problem = result.get("not_run") or result.get("stopped") or result.get("error")
        if problem:
            raise Failed("%s: %s" % (name, problem))
        return result

    def leads(self, segment):
        """Verified, contactable limited companies, best first. Honours do-not-contact and bounces."""
        conn = sqlite3.connect(str(self.db_path), timeout=60)
        conn.row_factory = sqlite3.Row
        bounced, dnc = self.load_bounces(), self.load_dnc()
        rows = conn.execute("SELECT * FROM companies WHERE prefilter_status='candidate' AND is_edu=1 AND "
                            "verify_status='valid' AND email<>'' AND COALESCE(segment,'agency')=? "
                            "ORDER BY COALESCE(lead_score,0) DESC", (segment,)).fetchall()
        conn.close()
        out = []
        for r in rows:
            email = r["email"].lower()
            if (r["dnc"] or email in bounced or self.is_dnc(email, r["domain"], dnc)
                    or not self.limited(r["name"], r["company_category"])):
                continue
            out.append({"company_number": r["company_number"], "name": r["name"], "town": r["town"] or "",
                        "website": r["website"] or "", "phone": r["phone"] or "",
                        "contact": ("%s %s" % (r["dm_first"] or "", r["dm_last"] or "")).strip(),
                        "role": r["dm_role"] or "", "email": email,
                        "details": {words: str(r[column]) for column, words in DETAILS
                                    if column in r.keys() and r[column] not in (None, "")}})
        return out


class Practice:
    """Stands in for leads-engine so the screen can be tried for free."""

    def __init__(self, delay=1.0):
        self.delay, self.made = delay, []

    def stage(self, name, limit, segment):
        time.sleep(self.delay)
        if name == "website":
            return {"processed": limit}
        if name == "personalise":
            for _ in range(random.randint(1, 3)):
                number = "PRACTICE%06d" % random.randrange(10 ** 6)
                self.made.append({"company_number": number, "name": "Practice Agency %s Ltd" % number[-6:],
                                  "town": "Practice town", "website": "https://example.com", "phone": "",
                                  "contact": "Sample Person", "role": "Director", "email": "sample@example.com",
                                  "details": {"Company number": number, "Subsector": "Supply teaching", "Lead score": "70",
                                              "Suggested opening line": "Made-up line for practice."}})
        return {}

    def leads(self, segment):
        return self.made


def carry_out(run, crm, engine):
    checked = run["checked"]

    def say(stage="", leads=(), **more):
        return crm.call(action="report", run=run["id"], stage=stage, checked=checked, leads=list(leads), **more)

    def finish(status, message=""):
        say(status=status, message=message)

    try:
        engine.stage("prefilter", None, None)
        # Leads already paid for come first and cost nothing.
        state = say("Looking through leads already found", engine.leads(run["segment"]))
        while True:
            if state["found"] >= run["wanted"]:
                return finish("done")
            if state["stop"]:
                return finish("stopped")
            size = min(BATCH, run["max_checked"] - checked)
            if size <= 0:
                return finish("done", "Reached the limit of companies to check")
            for name, words in STAGES:
                if say(words)["stop"]:
                    return finish("stopped")
                result = engine.stage(name, size, run["segment"])
                if name == "website":
                    searched = result.get("processed", 0)
                    checked += searched
            state = say("Adding new leads", engine.leads(run["segment"]))
            if searched == 0 and state["found"] < run["wanted"]:
                return finish("done", "No more companies left to check")
    except Failed as error:
        finish("failed", str(error))


def main():
    practice = "--practice" in sys.argv
    url = os.environ.get("CRM_URL", "http://localhost:3100")
    token = os.environ.get("WORKER_TOKEN", "practice" if practice else "")
    if practice:
        engine = Practice()
    else:
        folder = os.environ.get("LEADS_ENGINE_DIR")
        if not folder or not token:
            sys.exit("Set LEADS_ENGINE_DIR and WORKER_TOKEN, or use --practice")
        engine = LeadsEngine(folder)
    crm = Crm(url, token, practice)
    print("Waiting for searches from %s%s" % (url, " (practice)" if practice else ""), flush=True)
    while True:
        try:
            run = crm.call(action="next")["run"]
            if run:
                print("Searching for %s leads" % run["wanted"], flush=True)
                carry_out(run, crm, engine)
                print("Finished", flush=True)
        except OSError as error:
            print("Cannot reach the CRM: %s" % error, file=sys.stderr, flush=True)
        time.sleep(3)


if __name__ == "__main__":
    main()
