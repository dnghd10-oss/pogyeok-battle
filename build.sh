#!/bin/sh
# 개발용: src 폴더의 코드를 js/game.js 한 파일로 묶어요. (게임만 쓰는 경우엔 필요 없음)
# 필요: Node.js  →  npx esbuild 사용
npx esbuild src/app.js --bundle --format=iife --target=es2020 --external:https://* --outfile=js/game.js --legal-comments=none
