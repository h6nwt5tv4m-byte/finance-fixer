# 자유게시판 운영과 복구

게시판은 Flask와 SQLite를 사용한다. 배포 코드는 /opt/finance-board/current, 운영 DB는 /var/lib/finance-board/board.sqlite에 둔다. 홈페이지 메뉴가 board.finance-fixer.net을 가리킨다. 같은 호스트에서 cloudflared가 /run/finance-board-web.sock으로 연결한다.

## 인증과 백업

systemd는 앱에 세션 서명 키(board.key)와 작성자 식별 키(identity.key)를 별도 전달한다. 세션 키를 회전할 때 작성자 식별 키는 유지한다. DB에는 식별 키의 지문이 기록되어 다른 키를 사용하면 기동이 중단된다. 공개 개설 전의 운영자 초기 글만 있는 저장소에는 최초 키를 등록할 수 있다. 지문 없는 저장소에 사용자 글·댓글·차단 정보가 있으면 시작을 중단하며, 확인된 원본에서 복구해야 한다. 메일 자격증명은 전송 전용 서비스에만 전달한다.

매일 03시 35분(한국 시간)에 SQLite 백업을 만들고 최근 7일분을 /var/lib/finance-board-backup에 보관한다. 백업에서는 로그인 세션과 미사용 인증번호를 제거한다. /etc/finance-board의 비밀키는 DB와 분리하여 권한 0600으로 보관하고, 복구용 키는 /var/backups/finance-board-keys에 별도로 둔다.

## 복구

1. 선택한 스냅샷을 아래의 비공개 복구 작업 디렉터리로 복사하여 무결성, 글 수, 식별 키 지문을 확인한다. 백업 날짜 이후 글·삭제·차단 변경분의 복구 가능 여부를 확인한다.
2. 칼럼 타이머와 백업 타이머, finance-board-web.socket, finance-board.service를 멈춘다. 이미 실행 중인 finance-board-columns.service와 finance-board-backup.service도 종료되었는지 확인한 뒤 복구를 시작한다. 복구에 쓸 사본은 이 과정 전에 별도 위치에 복사해 둔다. 현재 DB 및 같은 이름의 WAL·SHM 파일을 한꺼번에 별도 보호 경로에 보관한다.
3. 확인한 DB 사본을 finance-board 사용자 소유, 0600 권한으로 설치한다. 스냅샷에 대응하는 identity.key를 복구한다. 이전 방식으로 만든 사본에는 로그인 세션과 OTP가 들어 있을 수 있으므로 서비스 기동 전에 sessions와 challenges를 비운다.
4. 게시판 사진(images)과 공지(pinned)는 글과 같은 DB에 있어 스냅샷과 함께 되돌아간다. 스냅샷 이후 삭제·숨김한 글과 사진이 다시 열리고 공지도 당시 값으로 돌아가므로, 기동 전 보존해 둔 최신 DB와 글 ID를 대조해 그 사이 삭제된 글은 다시 지우고 숨김·공지를 최신 상태로 맞춘다. 대조할 수 없는 사용자 글은 숨김으로 두고 확인 후 공개한다.
5. 서비스·소켓·백업과 칼럼 타이머를 재개한다. 운영자와 작성자가 이메일을 새로 인증하고 권한별 목록·비밀글·차단이 맞는지 확인한다.

## 상담 기록 복구

상담이나 삭제 표식이 포함된 백업으로 기동할 때는 아래 복구 확인을 먼저 마친다. 확인을 기다리는 사본에서는 웹 서비스를 시작하지 않는다. 운영 DB를 교체하기 전에 백업을 **별도의 작업 사본**으로 복사하고, 서비스가 멈춘 시점의 최신 DB를 WAL까지 일관성 있게 보존한다. 해당 DB의 삭제 기록이 최신임을 확인한 뒤 현재 릴리스에서 `python3 maintenance.py restore-consultations <작업사본> <검증된-최신DB>`를 실행한다. 삭제·만료 건은 제외되고 그 밖의 상담과 진행 이력을 복구한다. 삭제 표식은 임의 ID와 시각만 90일간 보관한다. 이전 복구에서 상담을 폐기한 시각도 이후 복구에 이어지므로 더 오래된 사본을 가져와도 해당 시점 이전의 상담은 복원되지 않는다. 최신 삭제 기록을 확보할 수 없으면 `<검증된-최신DB>` 대신 `--discard`를 지정해 상담 내용 없이 게시판을 복구한다. 이 확인은 운영 DB나 원본 백업을 대상으로 실행하지 않는다. 상담 테이블 자체가 없는 도입 전 스냅샷에는 이 단계가 필요하지 않다. 그 사본을 기동하면 새 삭제 기록으로 시작하므로 이전 상담 백업과 조합할 수 없다. 상담 행은 있지만 삭제 표식 기능 도입 전인 구버전 사본은 서비스 기동 전 작업 사본에 `--discard`를 실행한다.

상담이 포함될 수 있는 원본 DB·WAL·SHM과 스냅샷의 임시 복구 사본은 루트 전용 `/var/lib/finance-board-backup/restore-work/<작업 시작 Unix 초>`에 모은다(디렉터리 0700). 복구와 무결성 점검을 끝내면 해당 작업 디렉터리를 즉시 정리하고 백업 타이머를 재개한다. 일별 백업 실행은 중단 후 24시간이 지난 작업 디렉터리를 우선 정리한다.

## 아파트 감사·관리비 칼럼

공식 블로그 financefixer의 공개 RSS를 매일 한국시간 08:20, 12:20, 20:20에 확인한다. 관리비·생활정보 및 회계감사·외부감사에서 아파트 감사나 공동 관리비 주제가 확인된 글을 골라 공개 본문을 게시한다. 표는 행 단위로 옮긴다. 공식 원문 CDN의 본문 도판과 필요한 GIF를 최대 3개까지 글과 함께 저장하고 원래 문단 위치에서 보여 준다. 건수는 양수인데 표시 비율이 0.0%인 표에는 반올림을 설명하는 자체 GIF를 우선한다. 나머지 사진은 관련 자료 링크로 볼 수 있다. 긴 글은 4,000자 안에서 완결된 본문 단락까지 싣는다. 최초 설정 이후 글부터 게시하며 블로그 글번호를 보존해 재시도와 운영자 삭제 뒤에도 중복 게시를 방지한다.

웹과 칼럼 수집기는 같은 current 릴리스와 가상환경을 읽는다. requirements.txt의 패키지와 column-assets 디렉터리까지 설치한다. 릴리스를 바꿀 때 수집 타이머를 잠시 멈추고 실행 중인 회차가 끝난 뒤 웹을 먼저 시작해 스키마를 준비한다. 이후 finance-board-columns.service와 .timer를 적용한다. 미디어 수집만 되돌릴 때는 기존 수집기 경로와 유닛으로 복귀하고, 이미 저장한 GIF와 본문 위치를 읽는 웹 릴리스는 유지한다. systemctl enable --now finance-board-columns.timer로 시작한다. 중단은 systemctl disable --now finance-board-columns.timer로 하고, 발행 대조 기록은 보존한다. 글별 대기 기록은 RSS에서 내려간 뒤에도 재시도에 사용한다.

첫 연재글은 운영자 명의로 별도 게시한 [드라마 〈아파트〉의 178억, 회계사는 어디부터 볼까?](https://board.finance-fixer.net/p/50979288e2687104d1fceab5)이다. 게시물의 관련 자료는 [질문과 공사비 대조표가 있는 사진 칼럼](https://finance-fixer.net/columns/apartment-reserve/)으로 연결된다.

## 맥미니의 암호화 백업

hj의 03:35 한국시간 스냅샷을 미니의 `com.user.finance-board-offsite`가 03:55와 05:55 및 미니 시작 때 가져온다. 날짜명은 hj의 UTC 기준이다. 예를 들어 한국 12월 1일 03:35 사본은 `11월 30일.zip`이다. 미니에서 관리하는 경로는 `/private/var/db/finance-board-offsite`(root 0700, Time Machine 제외)다. 최근 7회차의 ZIP은 날짜별로 1개이며 안에는 CMS AES-256-GCM 암호문 1개와 원본 SQLite SHA-256이 있다. 이미 받은 날짜도 원본과 다시 확인한다. 수신이 끊겨도 정해진 보존기간이 지난 사본은 정리하므로 연속 실패는 7일 이내에 대응한다. 시스템 작업의 종료 코드와 `/var/log/finance-board-offsite.log`에 실패 날짜가 남는다.

hj에는 `finance-board-export`를 `/usr/local/libexec/`의 root 소유 0755로 설치한다. `/etc/finance-board-offsite/`에는 공개 수신 인증서 `recipient.pem`과 관리 맥에서 검증한 `escrow.sha256`을 root 소유로 설치한다. 후자는 `/etc/finance-board/{board,identity,mail}.key` 각각과 수신 인증서의 절대 경로 SHA-256 목록이다. 미니에는 `finance-board-receive`를 같은 실행 경로에, plist를 `/Library/LaunchDaemons/`에 설치한다. 미니 root 소유 0600 `/etc/finance-board-offsite/ssh.conf`에 `board-backup-source` 호스트, 로그인 계정·키·검증된 호스트키·엄격한 확인·접속 제한시간을 구성한다. 게시판은 두 장비에서 복호화 개인키를 사용하지 않는다.

복구 개인키·공개 인증서·암호화된 서비스 키 에스크로는 FileVault가 켜진 별도 관리 맥의 `~/.local/share/finance-board-recovery/`에 사용자 전용으로 보관한다. 운영 키를 교체할 때는 새 에스크로를 별도 파일로 만들고 실제 복호화한 세 파일의 지문과 운영 키를 대조한 후 hj의 기대 지문을 갱신한다. 이전 7일 사본에 필요한 키는 그 기간 동안 보존한다. 이 장비를 교체할 때는 복구 자산을 먼저 이전·검증한다.

복구할 때는 미니에서 고른 날짜의 ZIP을 읽고 `unzip -p 날짜.zip 날짜.sqlite.cms` 출력을 관리 맥의 OpenSSL 3 이상 `openssl cms -decrypt -binary -inform DER -recip recipient.pem -inkey decryption.pem`에 연결한다. 종료 성공을 확인하고, 평문은 접근이 제한된 임시 복구 환경에서만 다룬다. 원본 SHA-256은 ZIP 주석에 있다. 복원 DB의 지문·무결성·식별 키 및 세션/OTP 각 0건을 확인한다. 같은 절차로 서비스 키 에스크로를 열면 `board.key`, `identity.key`, `mail.key`를 얻는다. 실제 기동 전 위의 게시글·사진 숨김 및 상담 삭제 기록 대조를 적용한다. 상담 행·삭제표식·폐기 이력이 없는 사본에는 복구 대기 표식이 없을 수 있다. 최신 기록이 소실된 경우 이전 사본 조합으로 상담이 되살아나는 것을 막으려면, 현재 스키마인 **격리 작업 사본**에만 `INSERT OR REPLACE INTO settings(name,value) VALUES ('consultation-restore-pending','1')`을 적용한 뒤 기존 `restore-consultations <작업사본> --discard`를 실행한다. 이로써 기존 복구 도구가 상담 이력과 폐기 기준 시각을 함께 처리한다. 운영 DB에는 이 SQL을 실행하지 않는다.
