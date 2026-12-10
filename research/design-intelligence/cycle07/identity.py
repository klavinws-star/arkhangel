"""Load the exact portable advisory checker; not automatically executed by host."""
import importlib.util,pathlib
p=pathlib.Path(__file__).resolve().parent.parent/"design-intelligence"/"references"/"identity-audit.py"
spec=importlib.util.spec_from_file_location("di_identity_audit",p)
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
identity,audit,evaluate=module.identity,module.audit,module.evaluate
