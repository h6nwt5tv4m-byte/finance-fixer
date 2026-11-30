# 공개 FAQ 검색 목록

미니의 net.finance-fixer.faq-search가 로그인 시와 매시간 운영 /faq/의 글 주소를 읽어 faq/sitemap.xml과 비교한다. 차이가 있을 때만 최신 main의 같은 목록과 대조하고, 추가할 글은 운영 본문과 해당 커밋 파일의 바이트까지 확인한다. 사이트맵만 정상 push하고 Pages에 반영된 결과를 확인한다. main이 먼저 바뀌거나 배포 중이면 다음 회차에 다시 비교한다.

실행기는 미니의 ~/.local/share/faq-search/sync.py이고 로그는 같은 폴더 run.log에 남는다. 기존 회계법인 갱신용 Python 환경의 requests 및 미니의 기존 GitHub 인증을 사용한다. 원고 승인·FAQ 페이지 생성은 기존 구맥 작업이 수행한다.
