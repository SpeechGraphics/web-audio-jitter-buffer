# Build server
FROM golang:1.24-alpine AS go-builder

RUN apk add --no-cache git build-base

WORKDIR /app
COPY go.mod go.sum* ./
RUN go mod download
COPY main.go ./
RUN --mount=type=cache,target=/root/.cache/go-build \
    --mount=type=cache,target=/go/pkg/mod \
    CGO_ENABLED=0 GOOS=linux go build -o /tmp/audio-streamer main.go

# Build Web Audio Jitter Buffer (Rust + TS)
FROM rust:1-slim AS js-builder

# Install Node.js
RUN apt-get update && apt-get install -y curl git jq
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
RUN apt-get install -y nodejs
RUN rustup target add wasm32-unknown-unknown

# # Install wasm-pack
# RUN curl https://drager.github.io/wasm-pack/installer/init.sh -sSf | bash

WORKDIR /app

# Copy manifest files first to cache dependencies
COPY --from=project_root ts/package.json ts/package-lock.json ./ts/
COPY --from=project_root rust/common/Cargo.toml rust/common/Cargo.lock ./rust/common/
COPY --from=project_root rust/analyzer/Cargo.toml rust/analyzer/Cargo.lock ./rust/analyzer/
COPY --from=project_root rust/player/Cargo.toml rust/player/Cargo.lock ./rust/player/

# Unified target directory for Rust to ensure cache mount consistency
ENV CARGO_TARGET_DIR=/app/rust/target

# Pre-install wasm-bindgen-cli to avoid wasm-pack reinstalling it
# Note: We don't mount /usr/local/cargo/bin as a cache because it contains the rust toolchain
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    WASM_BINDGEN_VERSION=$(awk '$1=="name" && $3=="\"wasm-bindgen\"" {f=1} f && $1=="version" {print substr($3,2,length($3)-2); exit}' rust/analyzer/Cargo.lock) \
    && cargo install wasm-bindgen-cli --version ${WASM_BINDGEN_VERSION}

# Install npm dependencies
WORKDIR /app/ts
RUN --mount=type=cache,target=/root/.npm \
    npm install

# Now copy the actual source code
WORKDIR /app
COPY --from=project_root rust ./rust
COPY --from=project_root ts ./ts

# Build WASM and TS
WORKDIR /app/ts
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    --mount=type=cache,target=/root/.cache \
    --mount=type=cache,target=/app/rust/target \
    npm run build

# Put everything together
FROM alpine:3.20

RUN apk add --no-cache ffmpeg ca-certificates

WORKDIR /app

COPY --from=go-builder /tmp/audio-streamer /app/audio-streamer
COPY --from=js-builder /app/ts/dist /app/lib
COPY static /app/static

# Default command
CMD ["/app/audio-streamer"]