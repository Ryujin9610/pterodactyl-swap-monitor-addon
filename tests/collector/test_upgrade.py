import os, tempfile, subprocess, hashlib, shutil
from pathlib import Path
SOURCE = Path(__file__).resolve().parents[2] / "collector" / "upgrade.sh"
OLD = "# Original collector\n"
NEW = "# Updated collector\n"
def run_test(name, expected):
    with tempfile.TemporaryDirectory(prefix="swapmon-test-") as tmp:
        root = Path(tmp)
        app, conf, package, mocks = [root / n for n in ("app", "conf", "package", "mocks")]
        for directory in (app, conf, package, mocks): directory.mkdir()
        (app / "collector.py").write_text(OLD)
        (conf / "server-swap-monitor.env").write_text("TEST_CONFIGURATION=preserve\n")
        (package / "collector.py").write_text(NEW)
        script = SOURCE.read_text()
        for old, new in [("APP=/opt/server-swap-monitor",f"APP={app}"),("CONF=/etc/server-swap-monitor",f"CONF={conf}"),("/run/lock/server-swap-monitor-upgrade.lock",str(root / "upgrade.lock"))]:
            assert script.count(old)==1
            script=script.replace(old,new,1)
        root_guard = '[[ $EUID -eq 0 ]] || { echo "Run as root"; exit 1; }'
        assert script.count(root_guard) == 1
        script = script.replace(root_guard, ": # Privilege check omitted in isolated test copy", 1)
        (package / "upgrade.sh").write_text(script)
        verify = "#!/bin/bash\nset -eu\nif [[ ${1:-} == 0.2.0 && $TEST_CASE != success ]]; then exit 1; fi\nif [[ $TEST_CASE == rollback_failure && -f $TEST_ROOT/restarted ]]; then exit 1; fi\nexit 0\n"
        (package / "verify.sh").write_text(verify)
        mock = "#!/bin/bash\nset -eu\nif [[ $1 == is-active ]]; then exit 0; fi\nif [[ $1 == restart ]]; then\n if [[ $TEST_CASE == restart_failure && ! -f $TEST_ROOT/restarted ]]; then touch $TEST_ROOT/restarted; exit 1; fi\n touch $TEST_ROOT/restarted; exit 0\nfi\nexit 99\n"
        (mocks / "systemctl").write_text(mock)
        (mocks / "systemctl").chmod(0o755)
        files = ["collector.py", "verify.sh", "upgrade.sh"]
        (package / "SHA256SUMS").write_text("".join(hashlib.sha256((package / f).read_bytes()).hexdigest()+"  "+f+"\n" for f in files))
        env = dict(os.environ, PATH=str(mocks)+":"+os.environ["PATH"], TEST_CASE=name, TEST_ROOT=str(root))
        result = subprocess.run(["bash",str(package / "upgrade.sh")],env=env,capture_output=True,text=True,timeout=30)
        print(result.stdout,end="")
        print(result.stderr,end="")
        assert result.returncode==expected,(name,result.returncode,expected)
        assert (app / "collector.py").read_text()==(NEW if name=="success" else OLD)
        assert (conf / "server-swap-monitor.env").read_text()=="TEST_CONFIGURATION=preserve\n"
        backups=list(app.glob("backup.*/collector.py"))
        assert len(backups)==1 and backups[0].read_text()==OLD
        print(f"{name}: PASSED (exit code {result.returncode})\n")
for name, expected in [("success",0),("verification_failure",1),("restart_failure",1),("rollback_failure",2)]:
    run_test(name,expected)
print("ALL UPGRADE AND ROLLBACK TESTS PASSED")
