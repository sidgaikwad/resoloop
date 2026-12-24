# Starts everything with one word: make
#
# This file only runs the project's own commands, in the right order.
# Run it as often as you like: each step skips what is already done.
#
# The lines under a name must begin with a tab, not spaces. That is a rule of make.

# mise runs a command with the Node.js version in mise.toml, whatever your computer uses.
# GitHub has no mise, but it already has the right Node.js, so there we add nothing.
RUN := $(if $(shell command -v mise 2>/dev/null),mise exec --)

# These are names of jobs, not of files.
.PHONY: start setup stop tools

# "make" alone runs the first job in this file, so this one stays first.
start: setup
	@for port in 3000 4000; do \
		if nc -z localhost $$port 2>/dev/null; then \
			echo "Port $$port is taken. If Resoloop already runs in another window, use that one, or press Ctrl+C there first."; \
			exit 1; \
		fi; \
	done
	@echo
	@echo "Website: http://localhost:3000"
	@echo "API:     http://localhost:4000/docs"
	@echo "Press Ctrl+C to stop them. The database keeps running until you type: make stop"
	@echo
	@$(RUN) pnpm dev

# Everything except starting the website and the API.
setup: tools .env
	$(RUN) pnpm install
	$(RUN) pnpm infra:start
	$(RUN) pnpm db:migrate
	$(RUN) pnpm db:seed

# Stops the database, Redis and file storage. Your data stays.
stop:
	$(RUN) pnpm infra:stop

# Your settings. This one is a file, so make runs it only when .env is missing,
# and never writes over the settings you changed.
.env:
	cp .env.example .env

# Finds a missing tool now, because later the same problem gives a confusing error.
tools:
	@$(if $(RUN),mise install)
	@grep -q "\"$$($(RUN) node --version | tr -d v)\"" mise.toml || \
		{ echo "You need the Node.js version in mise.toml. Install mise and it gets it for you: https://mise.jdx.dev"; exit 1; }
	@$(RUN) pnpm --version >/dev/null || \
		{ echo "You need pnpm. Install it from https://pnpm.io/installation"; exit 1; }
	@docker ps >/dev/null 2>&1 || \
		{ echo "Docker is not running. Install it or open it, wait until it is ready, then type make again."; exit 1; }
