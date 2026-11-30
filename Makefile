PY ?= python3
NODE ?= node

.PHONY: all build check test test-py test-js e2e serve clean

all: build check test

build:
	$(PY) scripts/build.py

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
