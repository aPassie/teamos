# multi-stage build for the go scoring service
FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY . .
RUN go build -o /bin/scoring ./cmd/server

FROM alpine:3.21
COPY --from=build /bin/scoring /bin/scoring
EXPOSE 8080
CMD ["/bin/scoring"]
