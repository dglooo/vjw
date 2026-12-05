# ChatGPT → VeeJay Wizard: шейдеры из чата

VeeJay Wizard — визуализатор музыки в браузере. Его редактор шейдеров **G** принимает код по сети: ИИ пишет шейдер
(GLSL), отправляет его в редактор, получает ошибки компиляции по строкам и исправляет их, а вы смотрите картинку под
музыку и говорите, что поменять. Связь идёт через ретранслятор на сервере сайта, и замок у него один: токен.
Несколько человек работают одновременно: у каждого браузера своя комната, а значит свой редактор.
Правила для шейдеров (их читает ИИ): страница `ai/shader-guide.md` этого сайта, `<SITE_URL>/ai/shader-guide.md`.

> **Важно (справка OpenAI на 21.11.2026):** на личных аккаунтах (Free, Go, Plus, Pro) новый GPT создать нельзя, а все
> Custom GPT отключат **11.12.2026**. Путь § 2 работает, только если у вас уже есть свой GPT (его можно редактировать)
> или ваше рабочее пространство (Business, Enterprise) ещё разрешает создавать GPT. Иначе § 6: Codex (он входит во все
> тарифы ChatGPT), Claude Code и другие агенты.

## 1. Что нужно

- От владельца сайта: адрес сайта `<SITE_URL>` (вида `https://<host>/vjw001`) и токен `<TOKEN>`. Токен никому не
  пересылайте.
- Откройте сайт → **Start** → **G** → в строке **Remote AI** вставьте токен → **Connect** (точка станет зелёной).
  Вкладка должна оставаться на экране.
- **Комната.** Каждый браузер сам получает свою комнату при первом Connect и помнит её: ничего вводить не нужно, только
  прочитайте код рядом с Connect (кнопка **Copy** копирует его) и назовите его ИИ, когда он спросит. В одной комнате один
  редактор: новая вкладка в той же комнате забирает связь у старой. Комната — адрес, а не замок: токен открывает все
  комнаты, поэтому давайте его только тем, кому доверяете.

## 2. GPT с Action

1. chatgpt.com/gpts → свой GPT → **Edit** (или **Create**, если вам это доступно) → вкладка **Configure**.
2. **Instructions**: вставьте текст из § 3 (GPT сам спросит код комнаты в начале разговора).
3. Внизу **Actions** → **Create new action**:
   - **Authentication** → **API Key**, **Auth Type**: **Bearer**, ключ: токен → **Save**.
   - **Schema**: вставьте JSON из § 4 и в `servers` замените `https://<host>/vjw001` на адрес сайта `<SITE_URL>`.
     Появятся 5 действий: `getGuide`, `getState`, `pushShader`, `sceneCall` (целая сцена: слои, эффекты, привязки к
     музыке, финиш; сохранение и версии), `exportShader`.
   - **Privacy policy**: нужна, только если вы делитесь GPT по ссылке или в Store (тогда подойдёт любая ваша
     страница, например адрес сайта). Лучше оставить GPT «Only me»: кто пользуется GPT, тот рисует в редакторе.
4. **Preview**: «нарисуй неоновые кольца, которые раздувает бас». На вопрос о вызове нажмите **Always allow**
   (экспорт спрашивает каждый раз). Затем **Update**.
5. ChatGPT не видит картинку (Action принимает только текст): говорите ему, что на экране.

## 3. Instructions (вставить как есть)

```text
You write Shadertoy-style GLSL for VeeJay Wizard. Before writing, call getGuide once and follow it.
Before the first other call, ask the user in one line: «Открой сайт → Start → G → Remote AI: какой там код комнаты
(рядом с Connect)?» Send that code as room in every getState, pushShader and exportShader call.
Use pushShader with still:false; read errors by line and fix; call getState before changing the user's code;
exportShader when the user likes it. You get no picture back: ask the user what they see.
A whole scene (guide section 10) goes through sceneCall: contract with refs:false (then ref:"<id>" for one ref's
inputs), scene.get (note rev), scene.check, scene.put with still:false and base = the rev you last read, stats,
scene.save with base when the user likes it (it is saved as "<name> (AI)" under Rework). scene.list with mine:true.
Every write needs base; on "changed since rev" call scene.get and retry. Never call still.
Never map sound straight to brightness; no strobes; light on a kick only through post.hit.
```

## 4. OpenAPI schema (вставить в Schema; в `servers` — адрес сайта вместо `https://<host>/vjw001`)

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "VeeJay Wizard shader editor",
    "description": "Live-code the G shader editor open in the site owner's browser: push GLSL, read the compile errors, export; build, save and version whole scenes.",
    "version": "1.2.0"
  },
  "servers": [{ "url": "https://<host>/vjw001" }],
  "paths": {
    "/__ai/guide": {
      "get": {
        "operationId": "getGuide",
        "summary": "The shader contract and the rules (markdown). Read it once before writing.",
        "responses": {
          "200": { "description": "The guide", "content": { "text/markdown": { "schema": { "type": "string" } } } }
        }
      }
    },
    "/__ai/state": {
      "get": {
        "operationId": "getState",
        "summary": "The code in the editor now, its last errors, and who wrote it last (AI or user).",
        "parameters": [{ "name": "room", "in": "query", "required": true, "description": "The user's room code, beside Connect in the G editor's Remote AI row: ask the user for it.", "schema": { "type": "string", "pattern": "^[a-z0-9]{1,16}$" } }],
        "responses": {
          "200": { "description": "The editor's state", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Answer" } } } }
        }
      }
    },
    "/__ai/shader": {
      "post": {
        "operationId": "pushShader",
        "summary": "Put GLSL into the editor and compile it. Answers status Playing, or the errors by line.",
        "x-openai-isConsequential": false,
        "parameters": [{ "name": "room", "in": "query", "required": true, "description": "The user's room code, beside Connect in the G editor's Remote AI row: ask the user for it.", "schema": { "type": "string", "pattern": "^[a-z0-9]{1,16}$" } }],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["code", "still"],
                "properties": {
                  "code": { "type": "string", "description": "The whole shader: Shadertoy-style GLSL ES 3.00 with mainImage, 1 to 65536 characters." },
                  "name": { "type": "string", "description": "A title for an unsaved draft." },
                  "still": { "type": "boolean", "description": "Always false: the answer then carries no PNG still (an Action cannot take one)." }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Playing, or the errors", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Answer" } } } }
        }
      }
    },
    "/__ai/call": {
      "post": {
        "operationId": "sceneCall",
        "summary": "A scene call (the guide's section 10): read the contract, check, play, save and version a whole scene.",
        "x-openai-isConsequential": false,
        "parameters": [{ "name": "room", "in": "query", "required": true, "description": "The user's room code, beside Connect in the G editor's Remote AI row: ask the user for it.", "schema": { "type": "string", "pattern": "^[a-z0-9]{1,16}$" } }],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["what"],
                "properties": {
                  "what": { "type": "string", "enum": ["contract", "scene.get", "scene.check", "scene.put", "scene.open", "scene.save", "scene.list", "version.save", "version.list", "version.restore", "stats"] },
                  "refs": { "type": "boolean", "description": "contract: always false here (each ref as id, name and kind only; the whole contract is too long for an Action)." },
                  "ref": { "type": "string", "description": "contract: one ref id; that ref's inputs in full." },
                  "mine": { "type": "boolean", "description": "scene.list: always true here (no built-in scenes)." },
                  "scene": { "type": "object", "additionalProperties": true, "description": "scene.check, scene.put: the scene document (the guide's section 10.1)." },
                  "base": { "type": "integer", "description": "Every write (scene.put, scene.open, scene.save, version.save, version.restore): the rev of your last scene.get or of your last write's answer." },
                  "still": { "type": "boolean", "description": "scene.put, version.restore: always false here (no PNG)." },
                  "sceneId": { "type": "string", "description": "scene.open: an id from scene.list." },
                  "name": { "type": "string", "description": "scene.save: the name; it is saved as <name> (AI)." },
                  "as": { "type": "string", "enum": ["new"], "description": "scene.save: a new scene every time." },
                  "note": { "type": "string", "description": "version.save: a note on the checkpoint." },
                  "n": { "type": "integer", "description": "version.restore: a version number from version.list." }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "The call's answer", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Answer" } } } }
        }
      }
    },
    "/__ai/export": {
      "post": {
        "operationId": "exportShader",
        "summary": "Download the editor's shader as <name>.glsl in the user's browser.",
        "parameters": [{ "name": "room", "in": "query", "required": true, "description": "The user's room code, beside Connect in the G editor's Remote AI row: ask the user for it.", "schema": { "type": "string", "pattern": "^[a-z0-9]{1,16}$" } }],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["name"],
                "properties": { "name": { "type": "string", "description": "The file name: letters, digits, spaces, _ and -." } }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "The file name, or why not", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Answer" } } } }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Answer": {
        "type": "object",
        "properties": {
          "ok": { "type": "boolean" },
          "status": { "type": "string" },
          "error": { "type": "string" },
          "errors": { "type": "array", "items": { "$ref": "#/components/schemas/Issue" } },
          "warnings": { "type": "array", "items": { "$ref": "#/components/schemas/Issue" } },
          "code": { "type": "string" },
          "author": { "type": "string" },
          "file": { "type": "string" },
          "rev": { "type": "integer", "description": "The draft's edit counter: send it as base on your next write." },
          "stats": { "type": "object", "additionalProperties": true, "description": "fps, gpuMs, jsMs, scale, late, limited, points, losses." }
        },
        "additionalProperties": true
      },
      "Issue": {
        "type": "object",
        "properties": {
          "at": { "type": "string", "description": "A scene call's field path, such as layers[0].gen.code." },
          "pass": { "type": "string", "description": "The shader pass: A-D, image, points or lines." },
          "line": { "type": "integer", "description": "The line of your code (0: none)." },
          "msg": { "type": "string" }
        }
      }
    },
    "securitySchemes": { "bearerAuth": { "type": "http", "scheme": "bearer" } }
  },
  "security": [{ "bearerAuth": [] }]
}
```

## 5. Если не работает

- `401`, «a wrong or missing token»: неверный токен в Authentication (API Key, Bearer, без пробелов).
- «no G editor open in room …» или «did not answer in 20 s» (у `sceneCall` — «in 30 s»): откройте сайт → Start → G →
  Remote AI → Connect; вкладка на экране; код комнаты рядом с Connect тот же, что знает ИИ (скажите ему код ещё раз).
- «the draft changed since rev …»: вы что-то поменяли руками; ИИ перечитает сцену (`scene.get`) и повторит.
- «paused after a GPU loss»: видеокарта сбросилась; нажмите «OK, resume remote AI» в уведомлении приложения.
- «the answer is too large»: ответ длиннее, чем принимает Action; ИИ должен звать `contract` с `refs: false`,
  `scene.list` с `mine: true`, `scene.put` с `still: false` и никогда `still`.
- «a bad room code»: код комнаты — от 1 до 16 латинских букв a–z или цифр; назовите ИИ код рядом с Connect.
- «the relay holds 32 rooms»: открыто 32 редактора, больше ретранслятор не держит; закройте лишние вкладки.
- `line 7: …`: ошибка GLSL в строке 7. ChatGPT правит и шлёт снова (скажите «исправь»).
- «another tab in this room took the connection»: в комнате один редактор; нажмите Connect в той вкладке, где смотрите.

## 6. Другие ИИ

- Claude Code: скилл `vjw-shader` (папку даёт владелец сайта) → `~/.claude/skills/`, затем `VJW_URL` и `VJW_AI_TOKEN`;
  код комнаты Claude спросит сам (или задайте `VJW_ROOM`).
- Codex (входит во все тарифы ChatGPT), Gemini CLI, любой агент с терминалом: дайте ему ссылку на правила (выше), адрес,
  токен и код комнаты. Вызовы те же, что в схеме § 4, с заголовками `Authorization: Bearer <TOKEN>` и
  `X-VJW-Room: <код>` (или `?room=<код>`), или скрипт скилла `node vjw-shader/scripts/vjw.mjs push my.glsl --room <код>`
  (Node ≥ 18): без `--no-still` он сохраняет кадр, и агент его видит. Целые сцены — команды `contract`, `scene …`,
  `version …`, `stats`, `still` того же скрипта (`SKILL.md` скилла, § 10 правил).
