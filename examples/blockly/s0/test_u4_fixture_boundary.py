import unittest
import threat_executor as threat
import update_executor as update
import backup_executor as backup
import recovery_executor as recovery
import log_executor as log
import guide_executor as guide

class U4FixtureBoundary(unittest.TestCase):
    def test_all_models_are_explicitly_fictional(self):
        for mod in (threat,update,backup,recovery,log,guide):
            with self.subTest(mod=mod.__name__):
                self.assertIs(mod.run_program(mod.correct_program())["fixture_only"], True)

    def test_backup_final_check_must_follow_copy(self):
        p=backup.correct_program()
        p.insert(1,p.pop())
        with self.assertRaises(backup.BackupError):
            backup.run_program(p)

    def test_repeated_virtual_recovery_requires_new_verification(self):
        p=recovery.correct_program()
        p.extend([dict(p[3]),dict(p[4])])
        with self.assertRaises(recovery.RecoveryError):
            recovery.run_program(p)
