# Build server
FROM golang:1.24-alpine AS go-builder

RUN apk add --no-cache git build-base

WORKDIR /app
COPY go.mod go.sum* ./
RUN go mod download
COPY main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /tmp/audio-streamer main.go

# Build Web Audio Jitter Buffer (Rust + TS)
FROM rust:1.80-slim AS js-builder

# Install Node.js
RUN apt-get update && apt-get install -y curl git
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
RUN apt-get install -y nodejs

WORKDIR /app

# Copy project files
COPY --from=project_root rust ./rust
COPY --from=project_root ts ./ts

# Install dependencies and build
WORKDIR /app/ts
RUN npm install

# Build WASM and TS
# Note: npm install installs wasm-pack, and the build scripts use it
# We need to ensure wasm-pack can find the rust toolchain (it should in this image)
RUN npm run build

# Put everything together
FROM alpine:3.20

RUN apk add --no-cache ffmpeg ca-certificates

WORKDIR /app

COPY --from=go-builder /tmp/audio-streamer /app/audio-streamer
COPY --from=js-builder /app/ts/dist /app/lib

# Default command
CMD ["/app/audio-streamer"]