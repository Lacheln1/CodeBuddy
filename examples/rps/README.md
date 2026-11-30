# 가위바위보 예제 (codebuddy 데모용)

`/codebuddy` 파이프라인을 시험하기 위한 작은 프로그램입니다. **컴퓨터가 항상 가위만 내는 버그가 일부러 들어 있습니다.** 테스트 도구도 일부러 두지 않았습니다. 이런 프로젝트에서 codebuddy가 새 도구를 설치하지 않고 재현 스크립트로 버그를 증명하는지 보기 위해서입니다.

```bash
node index.js 바위   # 몇 번을 실행해도 컴퓨터는 가위
```

## 시험하는 방법
레포 안에서 바로 돌리면 작업 브랜치가 이 레포에 생깁니다. 그래서 복사본에서 돌리는 것을 권장합니다.

```bash
cp -r examples/rps /tmp/rps && cd /tmp/rps
git init -q && git add -A && git commit -qm "init"
claude --plugin-dir <이 레포>/plugins/codebuddy
> /codebuddy 가위바위보 프로그램에서 가위만 나오는 버그를 수정해줘
```

모델 지정 예: `/codebuddy 가위바위보에서 가위만 나와. 고쳐줘. 리뷰는 sonnet, 계획·구현·판정은 opus`
