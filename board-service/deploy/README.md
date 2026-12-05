# 자유게시판 운영과 복구

게시판은 Flask와 SQLite를 사용한다. 배포 코드는 /opt/finance-board/current, 운영 DB는 /var/lib/finance-board/board.sqlite에 둔다. 홈페이지 메뉴가 board.finance-fixer.net을 가리킨다. 같은 호스트에서 cloudflared가 /run/finance-board-web.sock으로 연결한다.

## 인증과 백업

systemd는 앱에 세션 서명 키(board.key)와 작성자 식별 키(identity.key)를 별도 전달한다. 세션 키를 회전할 때 작성자 식별 키는 유지한다. DB에는 식별 키의 지문이 기록되어 다른 키를 사용하면 기동이 중단된다. 공개 개설 전의 운영자 초기 글만 있는 저장소에는 최초 키를 등록할 수 있다. 지문 없는 저장소에 사용자 글·댓글·차단 정보가 있으면 시작을 중단하며, 확인된 원본에서 복구해야 한다. 메일 자격증명은 전송 전용 서비스에만 전달한다.

매일 03시 35분(한국 시간)에 SQLite 백업을 만들고 최근 7일분을 /var/lib/finance-board-backup에 보관한다. 백업에서는 로그인 세션과 미사용 인증번호를 제거한다. /etc/finance-board의 비밀키는 DB와 분리하여 권한 0600으로 보관하고, 복구용 키는 /var/backups/finance-board-keys에 별도로 둔다.

## 복구

맥미니 사본을 사용하는 경우 아래 ‘맥미니의 암호화 백업’에 정한 복호화·댓글/사진 확인·빈 상담 사본의 삭제 기록 병합까지 완료한 뒤 서비스를 기동한다.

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

hj의 03:35 한국시간 스냅샷을 미니의 `com.user.finance-board-offsite`가 매시 55분과 미니 시작 때 가져온다. 날짜명은 hj의 UTC 기준이다. 예를 들어 한국 12월 1일 03:35 사본은 `2026-11-30.zip`이다. 미니에서 관리하는 경로는 `/private/var/db/finance-board-offsite`(root 0700, Time Machine 제외)다. 평상시 최근 7회차의 ZIP은 날짜별로 1개이며 안에는 CMS AES-256-GCM 암호문 1개와 원본 SQLite SHA-256이 있다. hj의 실제 최신 날짜를 조회하므로 지연 또는 재부팅 뒤 생성된 사본도 같은 방식으로 받는다. 이미 받은 날짜도 원본과 다시 확인한다. 같은 날짜 원본 지문이 바뀌거나 기존 ZIP이 손상되면 첫 사본을 보존하고, 검증한 대체본을 `날짜.recovery.zip`에 따로 둔 뒤 실패를 기록한다. 대체본은 새 사본 검증 후에만 최신 원본으로 교체하며 같은 7일 기한에 만료된다. 운영자는 두 판본을 격리 복원한 뒤 정본을 결정한다. 03:35 정기 백업 직후의 첫 수신은 03:55다. 날짜와 지문이 일치하면 미니에서 ZIP 전체 무결성만 검사하고 전송은 생략한다. 수신이 끊겨도 정해진 보존기간이 지난 사본은 정리하므로 연속 실패는 7일 이내에 대응한다. 시스템 작업의 종료 코드와 `/var/log/finance-board-offsite.log`에 실패 날짜가 남는다.

hj에는 `finance-board-export`를 `/usr/local/libexec/`의 root 소유 0755로 설치한다. `/etc/finance-board-offsite/`에는 공개 수신 인증서 `recipient.pem`과 관리 맥에서 검증한 `escrow.sha256`을 root 소유로 설치한다. 후자는 `/etc/finance-board/{board,identity,mail}.key` 각각, 메일 릴레이 설정 `/etc/finance-board/smtp.json`과 수신 인증서의 절대 경로 SHA-256 목록이다. 미니에는 `finance-board-receive`를 같은 실행 경로에, plist를 `/Library/LaunchDaemons/`에 설치한다. 미니 root 소유 0600 `/etc/finance-board-offsite/ssh.conf`에 `board-backup-source` 호스트, 로그인 계정·키·검증된 호스트키·엄격한 확인·접속 제한시간을 구성한다. 게시판은 두 장비에서 복호화 개인키를 사용하지 않는다. hj의 기존 백업 계정으로 `sudo -n /usr/local/libexec/finance-board-export --manifest`가 동작해야 한다. 새 전용 계정이라면 `visudo`로 그 계정에 root 소유의 이 exporter 한 개만 비밀번호 없이 실행하도록 허용하고 같은 명령으로 검증한다. 예를 들어 전용 계정명이 boardbackup이면 sudoers 항목은 `boardbackup ALL=(root) NOPASSWD: /usr/local/libexec/finance-board-export`이다. exporter는 날짜 하나 또는 `--manifest`만 받는다.

복구 개인키·공개 인증서·암호화된 서비스 키 에스크로·별도 암호화 SMTP 설정은 FileVault가 켜진 별도 관리 맥의 `~/.local/share/finance-board-recovery/`에 사용자 전용으로 보관한다. 운영 키나 메일 릴레이 설정을 교체할 때는 새 에스크로를 별도 파일로 만들고 실제 복호화한 변경된 파일의 지문과 운영 원본을 대조한 후 hj의 기대 지문을 갱신한다. 이전 7일 사본에 필요한 키는 그 기간 동안 보존한다. 이 장비를 교체할 때는 복구 자산을 먼저 이전·검증한다.

복구할 때는 미니에서 날짜 ZIP을 읽어 관리 맥의 OpenSSL 3 이상으로 연다. 접근이 제한된 새 작업 디렉터리(0700, 가능한 경우 RAM 파일시스템)를 준비한다. 아래는 Bash에서 실행할 DB 복호화 예시다. 실행 전 `zipfile`, `day`, `escrow`, `work`를 선택한 사본·UTC 날짜·관리 맥 복구 디렉터리·새 전용 작업 디렉터리의 절대 경로/값으로 지정한다.

```bash
set -euo pipefail
umask 077
test ! -e "$work/board.sqlite"
part=$(mktemp "$work/board.sqlite.XXXXXXXX")
trap 'rm -f "$part"' EXIT
unzip -p "$zipfile" "$day.sqlite.cms" | openssl cms -decrypt -binary -inform DER -recip "$escrow/recipient.pem" -inkey "$escrow/decryption.pem" -out "$part"
actual=$(shasum -a 256 "$part" | cut -d' ' -f1)
test "$actual" = "$(unzip -z "$zipfile" | tail -1)"
mv "$part" "$work/board.sqlite"
```

작업 사본의 무결성·식별 키와 세션/OTP 각 0건을 확인한다. 복구용 키나 SMTP 설정을 열 때도 접근이 제한된 작업 파일을 `-out`으로 지정한다. 실패한 산출물은 적용하지 않고 작업이 끝나면 평문을 정리한다. 같은 절차로 서비스 키 에스크로를 열면 `board.key`, `identity.key`, `mail.key`를 얻는다. 별도 SMTP 에스크로를 복호화해 `/etc/finance-board/smtp.json`에 root 0600으로 설치하고 운영 원본의 지문과 형식을 확인한다. 웹·메일 소켓과 릴레이 서비스는 기존 배포 유닛을 사용한다. 이메일 재인증 기능은 격리 시험의 메일 대역으로 검증한다.

운영 DB 교체 전에 다음 확인을 별도 복원 사본에 적용한다.

- 최신 삭제 기록이 있으면 비어 있던 상담 사본에도 최신 표식과 폐기 기준일을 병합한다. 현재 스키마에 `consultation-ledger-id`가 있고 복구 대기 표식이 없다면 **격리 작업 사본**에 `INSERT OR REPLACE INTO settings(name,value) VALUES ('consultation-restore-pending','1')`을 먼저 적용한다. 이어서 위의 `restore-consultations <작업사본> <검증된-최신DB>`를 수행한다. 최신 기록을 잃었으면 같은 준비를 거쳐 `--discard`로 상담·진행 이력을 폐기하고 기준 시각을 남긴다. 구버전은 위의 구버전 폐기 절차를 사용한다.
- 현재 DB와 대조할 수 있으면 글뿐 아니라 댓글별 ID·원글 ID·삭제·숨김 상태, 사진의 존재와 공개 범위도 최신 상태를 반영한다. 이후 삭제한 댓글·사진은 제거하고, 이후 숨긴 댓글을 숨긴다. 대조할 수 없으면 확인 전 사용자 글과 댓글을 숨긴다. 댓글은 공개 운영자 글에 달린 것도 포함한다. 사진은 부모 글의 공개 범위를 따르며, 최신 개별 사진 삭제 여부를 확인할 수 없는 첨부는 일단 제공을 중지한다. 확정 전에는 공개 서비스를 시작하지 않는다.
- 상담 복구가 끝날 때마다 작업 사본의 `settings` 중 `consultation-ticket-generation` 값을 새 난수로 교체한다. SQLite에서는 `INSERT OR REPLACE INTO settings(name,value) VALUES ('consultation-ticket-generation',lower(hex(randomblob(16))))`을 실행한다. 같은 ZIP을 반복 복구해도 이전 신청서가 다시 유효해지지 않는다.
- 회원 요청으로 삭제된 책갈피나 차단 상태는 최신 원본과 대조한다. 대조 자료가 없으면 복구 사본의 책갈피를 비워 삭제된 읽기 위치의 재동기화를 방지한다. **격리 DB에서만** 현재 시각(Unix 마이크로초)에 5초를 더한 값을 `settings.name='bookworm-restore-after-us'`로 저장한다. 웹서비스를 시작할 때 세션 서명 키 `board.key`를 새로 발급해 별도 에스크로도 갱신한다. 작성자 식별용 `identity.key`는 원본을 유지한다. 작업 사본에서 기준 시각은 `INSERT OR REPLACE INTO settings VALUES ('bookworm-restore-after-us',CAST((strftime('%s','now')+6)*1000000 AS TEXT))`로 설정할 수 있다. 서버는 복구 시각 이전에 선택한 위치와 선택 시각이 없는 전송을 거절하며, 복구 모드의 로그인 복귀 주소는 책 목록으로 정리하므로 예전 로그인 화면을 열어도 옛 장면을 자동 저장하지 않는다. 회원은 재인증 후 새 읽기 위치를 선택한다. 확인이 필요한 계정 차단은 공개 재개 전 대조한다.
- 칼럼 타이머는 웹서비스와 별도로 재개한다. 최신 원본이 있으면 글번호별 발행 이력과 대기 목록을 대조해 이미 발행 후 삭제한 글번호는 다시 발행되지 않게 한다. 최신 이력이 없으면 운영자가 RSS 대상과 기존 삭제 이력을 확인할 때까지 칼럼 자동 발행을 중지한다.

잘못된 날짜명인 일반 SQLite 스냅샷은 경고를 남기며, 원본 전용 폴더에서 수정일을 기준으로 같은 7일 보존 정책을 적용한다. 날짜를 확인할 수 없는 사본은 미니로 보내지 않는다. 운영자는 경고가 나면 정본과 파일명을 확인한다.

정제 사본의 settings에는 원본 DB 읽기 직전의 시각(offsite-capture-start-ns)이 남는다. 이전 회차까지 해당 날짜의 정기 시각과 대조한다. 일찍 만든 사본도 전송해 복구에 쓸 수 있게 보존하되 정기분 미생성으로 기록하며, 미니 검사가 03:35를 넘기면 새 원본 목록으로 한 번 더 대조한다. 이 기능 도입 전 사본은 원본 수정시각과 생성 서비스 일지로 확인하며, 기존 파일에 캡처 시각을 소급 기입하지 않는다.

정기 시각 전 보충본은 예정된 최근 7일분에 추가로 보관한다. 정기 시각 뒤에도 최신 날짜가 조기분이거나 전송 중 지문 변경을 발견하면 목록을 한 번 다시 조회한다. 그 후의 변경은 다음 시간별 검사에서 확인한다. 첫 ZIP과 가장 최근 대체본을 보존한다. 수신 전에 원본에서 이미 교체된 중간 판본은 별도로 보존되지 않는다.

운영자는 글마다 H.264/AAC MP4 한 편(32MiB 이하, 무음 허용)을 첨부할 수 있다. 서버에는 ffprobe·ffmpeg와 Python 3.11 이상이 필요하다. videos 테이블은 기존 SQLite 스냅샷에 포함되며 게시글 삭제 시 함께 삭제된다. 영상 합계는 256MiB까지 저장한다. 공개글은 로그인 없이 재생할 수 있고 비밀글과 숨긴 글은 같은 열람 권한을 적용한다.

## 홈 화면의 세금 쇼츠·칼럼 편입 (2026-12-01)

홈의 '영상으로 보는 세금' 13편과 '57건' 칼럼은 게시판 글로 옮겼다. 글은 `archive.json`에 있고, 운영자가 **한 번** 실행하는 명령으로 넣는다. 서비스 기동은 이 글을 만들지 않는다.

    sudo -u finance-board /opt/finance-board/venv/bin/python /opt/finance-board/current/archive.py /var/lib/finance-board/board.sqlite

- 새 릴리스를 한 번 기동해 `youtube` 테이블이 생긴 뒤에 실행한다. 칼럼 타이머를 멈추고 실행 중인 회차가 끝난 것을 확인한 다음 실행하고, 결과(`{"added":14,"already":0}`)와 글 14개를 확인한 뒤 타이머를 재개한다.
- 항목마다 `seeded`에 `archive:<key>` 표식을 남긴다. 다시 실행해도 표식이 있는 항목은 건너뛰며, 운영자가 숨기거나 지운 글도 되살리지 않는다. 한 건이라도 실패하면 전부 취소된다.
- 영상 글은 `youtube(post, video)`로 유튜브 영상에 연결된다. 글 보기 응답 중 실제로 플레이어를 그린 200 응답에만 `frame-src https://www.youtube-nocookie.com`이 붙는다.
- **편입 전 백업으로 복구할 때**: 그 사본에는 이 14개 글이 없다. 웹 소켓을 열기 전(서비스를 멈춘 복구 사본에서) 다음을 끝낸다. ① 현재 릴리스로 스키마를 준비한다(`python -c "from storage import initialize; initialize('<복구 사본>')"`). ② 최신 DB의 `seeded`에서 `archive:%` 표식과 글 ID의 삭제·숨김 여부를 대조한다. 그사이 지웠던 글은 복구 사본의 `seeded`에 그 표식만 먼저 넣어 건너뛰게 한다. ③ `archive.py --hidden <복구 사본>`으로 **숨김 상태로** 넣는다. ④ 계속 공개해도 되는 글만 운영자 화면에서 숨김을 푼다. 대조할 최신 DB가 없으면 전부 숨김으로 두고 하나씩 확인한 뒤 공개한다.
- **편입 뒤 백업으로 복구할 때**: 사본에는 글과 표식이 이미 있어 명령은 아무것도 하지 않는다. 백업 이후에 숨기거나 지운 편입 글은 사본에서 다시 공개 상태다. 일반 복구 절차 4번의 대조(삭제는 다시 지우고 숨김은 다시 숨김)를 편입 글(`owner='editorial'`, 글 ID = `seeded`의 `archive:` 항목)에도 똑같이 적용하고, 대조할 수 없으면 서비스를 열기 전에 편입 글을 숨김으로 둔다.
- **되돌릴 때의 순서**: ① 홈페이지(index.html)의 두 칸을 먼저 되살리고 Pages 반영을 확인 → ② 필요하면 편입 글을 **숨김**으로(삭제는 회원 댓글까지 지우고 되살릴 수 없다) → ③ 게시판 코드를 이전 릴리스로. 이전 코드는 `youtube` 테이블을 읽지 않으므로 그 글은 영상 없는 글로 보인다. 테이블과 행은 지우지 않는다.
- 홈의 `#videos` 자리는 문의 칸의 유튜브 채널 버튼으로 옮겨 두었다(예전 글의 링크가 끊기지 않게).

게시판 계정 DB를 복구하거나 교체할 때는 먼저 fiction-board.socket, finance-board-web.socket, fiction-board.service, finance-board.service를 모두 중지한다. 계정 DB와 서비스 복구 확인 후 두 소켓을 다시 시작한다. 작품 전용 소켓은 위임 코드 교환과 현재 회원 상태만 조회한다.

공개 e나라도움 안내 영상의 원본은 홈페이지 guides/enaradoom/guide.mp4에서 관리한다. 영상 공개를 철회할 때는 안내 페이지와 해당 파일도 함께 변경해 Pages에 배포한다.

홈페이지·작품 로그인·칼럼 수집 서비스는 `/etc/finance-board/admins.env`의 `BOARD_ADMINS`를 함께 읽는다. 파일이 없으면 운영자는 0명이고 일반 회원 로그인은 계속 동작한다.

- 처음 이관할 때는 실행 중인 홈페이지 서비스의 운영자 이메일 명단을 확인하고 기존 유닛을 백업한다. 같은 명단을 쉼표로 구분해 `BOARD_ADMINS=` 뒤에 넣은 환경 파일을 root 소유·0600으로 설치한다. 세 유닛을 교체한 후 `systemctl daemon-reload`와 `systemctl restart finance-board.service fiction-board.service`를 실행한다. 칼럼 수집기는 다음 예약 실행부터 새 설정을 읽는다.
- 명단을 변경할 때는 환경 파일과 접근이 제한된 최신 복구용 사본을 함께 갱신하고 위 두 웹 서비스를 재시작한다. 운영자와 일반 회원으로 작품에 입장해 각각 횟수 제한 없음과 잔여 횟수가 표시되는지 확인한다.
- 새 서버 복구 시에는 백업 DB와 별도로 보관한 최신 운영자 명단을 대조해 이 파일을 복원한다. 명단을 확인하지 못했으면 웹 로그인은 일반 회원 권한으로 열 수 있다. 칼럼 타이머는 명단 대조와 복원 후 재개한다. 설정 파일이 없으면 수집 유닛은 실행을 건너뛴다.
복구 도중 일반 회원 로그인을 먼저 열었고 운영자 세션의 유효성을 확인할 수 없다면, 명단 복원 전에 해당 계정의 기존 세션을 만료시키고 이메일 인증 후 운영 권한을 확인한다.
