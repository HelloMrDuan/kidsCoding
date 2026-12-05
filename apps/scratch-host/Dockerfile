# KidsCoding Scratch GUI host image: standalone scratch-gui 15.3.0 + bridge.
# Build context: apps/scratch-host. The image serves the flattened site/
# in prod mode (SCRATCH_HOST_MODE=prod) on 8602. It does NOT contain
# dance-show-starter.sb3 (a derivative of duan's child's work): the
# machine bind-mounts the retained file read-only at deploy time.
# No NEXT_PUBLIC_* / Supabase config is baked in; the parent origin is
# supplied at run time via SCRATCH_PARENT_ORIGIN (deploy.sh sets it).

FROM node:20-bookworm AS build
WORKDIR /app
COPY prepare.mjs flatten.mjs contract.json host.html host.js host.css serve.mjs ./
ARG GIT_SHA
RUN npm pack @scratch/scratch-gui@15.3.0 \
 && node prepare.mjs \
 && GITHUB_SHA=${GIT_SHA} node flatten.mjs \
 && rm -f *.tgz \
 && test -f site/bridge-host.html \
 && test -f site/version.json \
 && test -f site/scratch-gui-standalone.js

FROM node:20-bookworm-slim AS run
WORKDIR /app
RUN groupadd -r app && useradd -r -g app app
COPY --from=build --chown=app:app /app/site ./site
COPY --from=build --chown=app:app /app/serve.mjs ./serve.mjs
USER app
ENV SCRATCH_HOST_MODE=prod SCRATCH_PORT=8602 SCRATCH_BIND=0.0.0.0
EXPOSE 8602
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8602/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "serve.mjs"]
