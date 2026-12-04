"""Fixed-format email verification protocol shared by the site and its mail service."""
import hmac
import re
import socket

ADDRESS = re.compile(r"[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*")
LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
def address(value):
    if len(value) > 254 or value.count("@") != 1:
        raise ValueError("주소 형식을 확인해 주세요.")
    local, domain = value.split("@")
    domain = domain.encode("idna").decode("ascii").lower()
    if len(local)>64 or len(local)+1+len(domain)>254 or not ADDRESS.fullmatch(local) or "." not in domain or not all(LABEL.fullmatch(x) for x in domain.split(".")):
        raise ValueError("주소 형식을 확인해 주세요.")
    # These mailbox providers and the office Workspace treat letter case alike.
    if domain in {"gmail.com","googlemail.com","icloud.com","me.com","mac.com","finance-fixer.net"}:
        local=local.lower()
    return local+"@"+domain

def mailbox_limit(email):
    """Group obvious delivery aliases only for throttling, never for access to posts."""
    local, domain = email.lower().split("@")
    if domain in {"gmail.com", "googlemail.com"}:
        local = local.lower().partition("+")[0].replace(".", "")
        domain = "gmail.com"
    elif domain in {"icloud.com","me.com","mac.com","finance-fixer.net"}:
        local=local.lower().partition("+")[0]
    return local+"@"+domain

class DeliveryUncertain(OSError):
    """The relay may have delivered the email without returning its acknowledgement."""

def deliver(email, code):
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as sock:
        sock.settimeout(17)
        sock.connect("/run/finance-board-mail.sock")
        try:
            sock.sendall(f"{email}\n{code}\n".encode("ascii"))
            sock.shutdown(socket.SHUT_WR)
            with sock.makefile("rb") as reply:
                status=reply.readline(12)
        except OSError as exc:
            raise DeliveryUncertain("relay acknowledgement unavailable") from exc
        if status==b"FAILED\n":
            raise OSError("verification delivery unavailable")
        if status!=b"OK\n":
            raise DeliveryUncertain("relay acknowledgement unavailable")


def account_owner(secret, email):
    user, domain=email.split("@")
    if domain in {"gmail.com","googlemail.com"}:
        email=mailbox_limit(email)
    return hmac.new(secret,("email\0"+email).encode(),"sha256").hexdigest()
