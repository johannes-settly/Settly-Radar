"""Run: python3 -m unittest data/pipeline/test_intern_rules.py"""

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import intern_rules as I  # noqa: E402
import radar_rules as R  # noqa: E402
from domain_rules import pick_strict  # noqa: E402

S = I.DEFAULT_SETTINGS


class Titles(unittest.TestCase):
    def test_intern_titles(self):
        for t in ["Software Engineering Intern", "Internship Marketing (6 months)", "Stagiair Finance", "Afstudeerstage Data",
                  "Working Student Sales", "Werkstudent HR", "Graduate Programme 2027", "Summer Analyst", "Trainee Traineeship Tech"]:
            self.assertTrue(I.is_intern_title(t, S), t)

    def test_not_intern(self):
        for t in ["Senior Backend Engineer", "Internal Auditor", "International Sales Manager", "Stage Manager",
                  "MBO Stage Logistiek", "BBL Monteur"]:
            self.assertFalse(I.is_intern_title(t, S), t)


class Location(unittest.TestCase):
    def test_nl(self):
        for loc in ["Amsterdam", "Amsterdam, North Holland, Netherlands", "Eindhoven, NL", "Den Haag", "Remote - Netherlands", "Rotterdam"]:
            self.assertTrue(I.is_nl(loc), loc)

    def test_not_nl(self):
        for loc in ["Berlin, Germany", "London", "Remote", "", "New Amsterdam, NY"]:
            self.assertFalse(I.is_nl(loc), loc)


class International(unittest.TestCase):
    def test_english_ad_ok(self):
        self.assertTrue(I.is_international("We are looking for an intern to join our team in Amsterdam. You will work with data.", S))

    def test_dutch_ad_not(self):
        self.assertFalse(I.is_international("Wij zoeken een stagiair voor ons team. Je werkt samen met de afdeling en je bent student.", S))

    def test_dutch_enrolment_rules_out(self):
        self.assertFalse(I.is_international("You must be enrolled at a Dutch university to apply for this internship.", S))
        self.assertFalse(I.is_international("Fluent Dutch is required for this internship in our team.", S))
        self.assertFalse(I.is_international("Creative internships (Dutch speaking). Join our team in Amsterdam.", S))


class Intake(unittest.TestCase):
    T = date(2026, 12, 9)

    def test_explicit_month_year(self):
        self.assertEqual(I.parse_intake("Start date: September 2027. Duration 6 months.", self.T), date(2027, 9, 1))

    def test_explicit_dutch(self):
        self.assertEqual(I.parse_intake("Startdatum: 1 februari 2027", self.T), date(2027, 2, 1))

    def test_month_without_year_rolls_forward(self):
        self.assertEqual(I.parse_intake("Starting in March, for 5 months", self.T), date(2027, 3, 1))

    def test_season(self):
        self.assertEqual(I.parse_intake("Our Summer Internship 2027 programme", self.T), date(2027, 6, 1))
        self.assertEqual(I.parse_intake("autumn intake", self.T), date(2027, 9, 1))

    def test_none(self):
        self.assertIsNone(I.parse_intake("Join our team as an intern.", self.T))

    def test_past_month_ignored(self):
        self.assertIsNone(I.parse_intake("Started in January 2026 with our first cohort", self.T))

    def test_next_default_intake_respects_close(self):
        self.assertEqual(I.next_intake([2, 6, 9], self.T, 2), date(2027, 6, 1))
        self.assertEqual(I.next_intake([9], date(2027, 8, 15), 2), date(2028, 9, 1))


class Window(unittest.TestCase):
    def test_window(self):
        self.assertEqual(I.window(date(2027, 8, 1), 7, 2), (date(2027, 1, 1), date(2027, 6, 1)))

    def test_weight_inside_and_outside(self):
        s = {"strength": 0.5, "half_life": 60, "window_start": "2027-01-01", "window_end": "2027-06-01"}
        self.assertEqual(R.signal_weight(s, date(2027, 2, 1)), 0.5)
        self.assertEqual(R.signal_weight(s, date(2026, 12, 31)), 0)
        self.assertEqual(R.signal_weight(s, date(2027, 6, 2)), 0)

    def test_weight_without_window_decays(self):
        s = {"strength": 1.0, "half_life": 30, "date": "2026-11-09"}
        self.assertEqual(R.signal_weight(s, date(2026, 12, 9)), 0.5)


class Fit(unittest.TestCase):
    def test_intern_programme_counts_as_international_hiring(self):
        base = {"on_ind": False, "ind_unsure": "", "employees": 300, "hq": "nl", "reloc": False, "foreign_entrant": False}
        without, _ = R.fit_v1(base)
        with_interns, parts = R.fit_v1({**base, "interns": True})
        self.assertEqual(with_interns - without, 30)
        self.assertIn("intern programme", parts[0]["label"])

    def test_sponsor_keeps_its_points(self):
        base = {"on_ind": True, "ind_unsure": "", "employees": 300, "hq": "nl", "reloc": False, "foreign_entrant": False, "interns": True}
        f, parts = R.fit_v1(base)
        self.assertEqual(parts[0]["points"], 30)
        self.assertTrue(parts[0]["label"].startswith("Recognised sponsor"))


class Website(unittest.TestCase):
    def test_takes_domain_spelled_from_the_name(self):
        hosts = ["linkedin.com", "nl.indeed.com", "kpnfresh.com", "kpn.com"]
        self.assertEqual(pick_strict(hosts, "KPN"), "kpn.com")
        self.assertEqual(pick_strict(["hikrobotics.com"], "Hikrobot Europe(Netherlands) B.V."), "hikrobotics.com")
        self.assertEqual(pick_strict(["fokkerservicesgroup.com"], "Fokker Services Group"), "fokkerservicesgroup.com")

    def test_rejects_other_businesses_with_a_shared_word(self):
        for name, host in [("DEPT®", "gallerydept.com"), ("Moog B.V.", "moogparts.com"), ("Ubiqu", "ubiquiti.com"), ("Rewire", "rewirefestival.nl")]:
            self.assertIsNone(pick_strict([host], name), name)

    def test_skips_directories_and_generic_names(self):
        self.assertIsNone(pick_strict(["linkedin.com", "glassdoor.nl"], "Picnic"))
        self.assertIsNone(pick_strict(["group.com"], "Solutions Group"))


class WeeklyCap(unittest.TestCase):
    def rows(self, kinds):
        return [{"key": str(i), "status": "list", "reason": "", "signals": [{"kind": k}]} for i, k in enumerate(kinds)]

    def test_caps_each_signal_and_fills_from_below(self):
        rows = self.rows(["intern_programme"] * 4 + ["new_sponsor"] * 3)
        cfg = {"intern_programme": {"weekly_cap": 2}, "new_sponsor": {"weekly_cap": None}}
        on = R.fill_list(rows, cfg, 4)
        self.assertEqual([r["key"] for r in on], ["0", "1", "4", "5"])
        self.assertEqual([r["status"] for r in rows[2:4]], ["wait", "wait"])
        self.assertIn("cap", rows[2]["reason"])
        self.assertEqual(rows[6]["status"], "list")

    def test_defaults_carry_the_caps(self):
        self.assertEqual(R.SIGNAL_DEFAULTS["intern_programme"]["weekly_cap"], 15)
        self.assertIsNone(R.SIGNAL_DEFAULTS["visa_ad"]["weekly_cap"])


if __name__ == "__main__":
    unittest.main()
