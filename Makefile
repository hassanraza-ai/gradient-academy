PY ?= python3
NODE ?= node

.PHONY: all build check content links test test-py test-js e2e serve clean

all: build check test

build:
	$(PY) scripts/build.py

content:
	$(PY) scripts/apply_content.py
	$(PY) scripts/build.py

links:
	$(PY) scripts/check_links.py

check:
	$(PY) scripts/build.py --check

test: test-py test-js

test-py:
	$(PY) -m unittest discover -s tests -p 'test_*.py' -v

test-js:
	$(NODE) --test tests

e2e:
	$(PY) scripts/e2e.py

serve:
	$(PY) scripts/serve.py

clean:
	rm -rf __pycache__ scripts/__pycache__ tests/__pycache__
