"""Runtime launch failures and inline-only model calls, without live inference."""
import io
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from interview.agent_runtime import invoke, login_status
from interview.storage import read_json, write_json


class AgentRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.settings = {"agent_model": "controlled-test-model", "agent_reasoning_effort": "low",
                         "agent_timeout_seconds": 5, "max_shell_commands_per_response": 0}

    def tearDown(self):
        self.temp.cleanup()

    def call(self, **kwargs):
        return invoke(self.root, "Inline fictional request", self.root / "schema.json", self.root / "invocation", self.settings, **kwargs)

    def test_missing_cli_has_durable_safe_diagnostics_before_any_launch(self):
        with patch("interview.agent_runtime.codex_executable", return_value=None), patch("interview.agent_runtime.subprocess.Popen") as launch:
            result = self.call(smoke=True)
        self.assertEqual(result["status"], "access_blocked")
        self.assertEqual(result["error_code"], "cli_not_found")
        self.assertEqual(read_json(self.root / "invocation/invocation.json"), result)
        launch.assert_not_called()

    def test_version_timeout_missing_executable_and_failed_probe_do_not_escape(self):
        failures = [FileNotFoundError("private installation path"), subprocess.TimeoutExpired("codex", 20),
                    subprocess.CompletedProcess([], 1, "", "private diagnostic")]
        for failure in failures:
            with self.subTest(failure=type(failure).__name__), patch("interview.agent_runtime.codex_executable", return_value="codex"), \
                 patch("interview.agent_runtime.subprocess.run", side_effect=failure if isinstance(failure, Exception) else None,
                       return_value=failure), patch("interview.agent_runtime.subprocess.Popen") as launch:
                result = self.call(smoke=True)
                self.assertEqual(result["status"], "access_blocked")
                self.assertNotIn("private", result["error"])
                self.assertEqual(read_json(self.root / "invocation/invocation.json"), result)
                launch.assert_not_called()

    def test_launch_failure_after_successful_version_check_is_recorded(self):
        with patch("interview.agent_runtime.codex_executable", return_value="codex"), \
             patch("interview.agent_runtime.subprocess.run", return_value=subprocess.CompletedProcess([], 0, "codex-cli fixture", "")), \
             patch("interview.agent_runtime.subprocess.Popen", side_effect=OSError("private launch error")):
            result = self.call(smoke=True)
        self.assertEqual(result["error_code"], "cli_unavailable")
        self.assertEqual(read_json(self.root / "invocation/invocation.json"), result)

    def test_inline_only_call_disables_shell_and_preserves_streamed_usage(self):
        def launch(command, **kwargs):
            write_json(self.root / "invocation/final.json", {"status": "ready"})
            return SimpleNamespace(stdin=io.StringIO(), stderr=io.StringIO(), returncode=0, wait=Mock(),
                stdout=io.StringIO(json.dumps({"type": "turn.completed", "usage": {"input_tokens": 12, "output_tokens": 5}}) + "\n"))
        with patch("interview.agent_runtime.codex_executable", return_value="codex"), \
             patch("interview.agent_runtime.subprocess.run", return_value=subprocess.CompletedProcess([], 0, "codex-cli fixture", "")), \
             patch("interview.agent_runtime.subprocess.Popen", side_effect=launch) as spawn:
            result = self.call(smoke=True)
        self.assertIn("features.shell_tool=false", spawn.call_args.args[0])
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["usage"], {"input_tokens": 12, "output_tokens": 5})

    def test_early_rejection_broken_pipe_retains_real_error_stream(self):
        class ClosedInput(io.StringIO):
            def write(self, value):
                raise BrokenPipeError("CLI rejected the request before reading it")
        child = SimpleNamespace(stdin=ClosedInput(), stdout=io.StringIO(), stderr=io.StringIO("controlled model rejection\n"),
                                returncode=1, wait=Mock())
        with patch("interview.agent_runtime.codex_executable", return_value="codex"), \
             patch("interview.agent_runtime.subprocess.run", return_value=subprocess.CompletedProcess([], 0, "codex-cli fixture", "")), \
             patch("interview.agent_runtime.subprocess.Popen", return_value=child):
            result = self.call(smoke=True)
        self.assertEqual(result["status"], "agent_error")
        self.assertIn("controlled model rejection", (self.root / "invocation/stderr.log").read_text())

    def test_login_probe_reports_a_blocker_instead_of_raising(self):
        for failure in (FileNotFoundError(), subprocess.TimeoutExpired("codex", 20)):
            with patch("interview.agent_runtime.codex_executable", return_value="codex"), \
                 patch("interview.agent_runtime.subprocess.run", side_effect=failure):
                self.assertFalse(login_status()["logged_in"])


if __name__ == "__main__":
    unittest.main()
