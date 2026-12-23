# The backup container: the database image (for pg_receivewal and pg_basebackup of the same
# version) plus the dbbackup tool. The build context is the repository root.
FROM golang:1.26-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
COPY cmd/dbbackup ./cmd/dbbackup
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /dbbackup ./cmd/dbbackup

FROM supabase/postgres:17.6.1.136
COPY --from=builder /dbbackup /usr/local/bin/dbbackup
COPY docker/backup/recover.sh /usr/local/bin/recover.sh
COPY docker/backup/fingerprint.sql /usr/local/share/fingerprint.sql
ENTRYPOINT ["dbbackup"]
CMD ["run"]
