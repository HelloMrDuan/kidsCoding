import unittest
import password_executor as password
import two_factor_executor as factor
import phishing_executor as phishing
import privacy_executor as privacy
import permission_executor as permission
import poster_executor as poster

class U2FixtureBoundary(unittest.TestCase):
    def test_all_models_are_explicitly_fictional(self):
        for mod in (password,factor,phishing,privacy,permission,poster):
            with self.subTest(mod=mod.__name__):
                self.assertIs(mod.run_program(mod.correct_program())["fixture_only"], True)

    def test_password_sample_requires_text(self):
        p=password.correct_program()
        p[2]["value"]=123
        with self.assertRaises(password.PasswordError):
            password.run_program(p)

    def test_missing_message_card_flag_is_invalid(self):
        p=phishing.correct_program()
        p[1].pop("link_mismatch")
        with self.assertRaises(phishing.PhishingError):
            phishing.run_program(p)
