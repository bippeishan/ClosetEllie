# syntax=docker/dockerfile:1

FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/closetEllie-api .

FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata \
    && adduser -D -u 10001 closetellie \
    && mkdir -p /data/uploads \
    && chown -R closetellie:closetellie /data
WORKDIR /app
COPY --from=build /out/closetEllie-api /app/closetEllie-api
USER closetellie
ENV ADDR=:8130 \
    UPLOAD_DIR=/data/uploads \
    TZ=Asia/Shanghai
EXPOSE 8130
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
    CMD wget -qO- http://127.0.0.1:8130/api/healthz || exit 1
ENTRYPOINT ["/app/closetEllie-api"]
