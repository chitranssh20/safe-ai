# One command to install, build and run the dashboard: `make`
# Each target installs dependencies first, so any target works on a fresh clone.

PORT ?= 4173
export PORT

.PHONY: all install start dev test typecheck build clean help

all: start

help:
	@echo "make          Install, build and start the dashboard on http://127.0.0.1:$(PORT)"
	@echo "make dev      Start the API (watch mode) and the Vite dev server (http://localhost:5173)"
	@echo "make test     Run the tests"
	@echo "make build    Typecheck and build the frontend"
	@echo "make clean    Remove dependencies and build output"

install:
	npm install

start: install
	npm start

dev: install
	npm run dev

test: install
	npm test

typecheck: install
	npm run typecheck

build: install
	npm run build

clean:
	rm -rf node_modules frontend/node_modules backend/node_modules frontend/dist
