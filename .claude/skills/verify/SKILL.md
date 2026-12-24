---
name: verify
description: Probar un cambio de la app (ga-launcher) abriéndola en un navegador real contra el Worker local con datos inventados. Usar antes de publicar cualquier cambio en index.html, css/, js/, sw.js o vendor/; no hace falta si solo cambian documentos o pruebas.
---

Pushear a `main` PUBLICA la app: esto va antes, en una rama.

1. **Entorno** (una vez por clon). `ga-portfolio-worker` clonado al lado, con `npm ci`; Node 24. En este repo:
   `git config core.hooksPath .githooks` y `git config user.email` con el mail anónimo de GitHub que ya usan los commits
   (`git log -1 --format=%ae`). Sin eso `npm test` da dos fallas que no son del cambio.
2. **La suite**: `npm test`.
3. **El navegador**: `node scripts/verificar-navegador.mjs`. Recorre 17 pantallas en teléfono y escritorio, el arranque
   sin señal, la clave rechazada y el bloqueo con PIN. Nunca habla con producción.
4. **Mirar las capturas** de `.verify/` de las pantallas que tocaste, en los dos tamaños. El script ve errores, pantallas
   vacías y desbordes; que se lea bien y sea lo que Guzmán pidió, no.
5. **Tratar de romper lo que cambiaste**: en una prueba suelta de Playwright, dos toques seguidos, el dato que falta o en
   cero, un nombre larguísimo, tema claro, el ojito cerrado, volver atrás. Si aparece una falla, primero la prueba que
   la muestra y después el arreglo.
6. **Decir qué corriste y qué mostró**, con la captura. Si algo no arrancó, el error tal cual: no darlo por probado.

No se puede probar acá, y hay que decirlo: Face ID, las notificaciones y los gestos de iOS (Chromium no es Safari).
Este repo es público: ninguna captura ni dato real entra en él.
