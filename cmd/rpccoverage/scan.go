// Source scanners for the RPC coverage report. Client calls come from `.call("name"` in the
// decompiled ActionScript. Server names come from the Go syntax tree: string literals passed to
// Register/register. A file that registers through a variable (a list or a route table) counts
// every string literal in it that the client also calls.
package main

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var clientCall = regexp.MustCompile(`\bcall\("([A-Za-z_][A-Za-z0-9_]*)"`)

type kind int

const (
	kindReal kind = iota
	kindStarter
	kindStub
)

func scanClient(root string) (map[string]string, error) {
	calls := map[string]string{}
	err := walkFiles(root, ".as", func(path string) error {
		body, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		for _, match := range clientCall.FindAllStringSubmatch(string(body), -1) {
			if _, seen := calls[match[1]]; !seen {
				calls[match[1]] = path
			}
		}
		return nil
	})
	return calls, err
}

func scanServer(root string, clientCalls map[string]string) (map[string]map[kind]bool, error) {
	registered := map[string]map[kind]bool{}
	err := walkFiles(root, ".go", func(path string) error {
		if strings.HasSuffix(path, "_test.go") {
			return nil
		}
		names, err := registeredNames(path, clientCalls)
		if err != nil {
			return err
		}
		for _, name := range names {
			if registered[name] == nil {
				registered[name] = map[kind]bool{}
			}
			registered[name][kindOf(path)] = true
		}
		return nil
	})
	return registered, err
}

func kindOf(path string) kind {
	slashed := filepath.ToSlash(path)
	switch {
	case strings.Contains(slashed, "/stub/"):
		return kindStub
	case strings.HasSuffix(slashed, "/activity/backlog_panels.go"):
		return kindStarter
	default:
		return kindReal
	}
}

func registeredNames(path string, clientCalls map[string]string) ([]string, error) {
	file, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.SkipObjectResolution)
	if err != nil {
		return nil, err
	}
	names := []string{}
	dynamic := false
	ast.Inspect(file, func(node ast.Node) bool {
		call, ok := node.(*ast.CallExpr)
		if !ok || !isRegister(call.Fun) || len(call.Args) < 2 {
			return true
		}
		if name, ok := stringLiteral(call.Args[0]); ok {
			names = append(names, name)
		} else {
			dynamic = true
		}
		return true
	})
	if !dynamic {
		return names, nil
	}
	ast.Inspect(file, func(node ast.Node) bool {
		if expr, ok := node.(ast.Expr); ok {
			if name, ok := stringLiteral(expr); ok && clientCalls[name] != "" {
				names = append(names, name)
			}
		}
		return true
	})
	return names, nil
}

func isRegister(fun ast.Expr) bool {
	switch f := fun.(type) {
	case *ast.SelectorExpr:
		return f.Sel.Name == "Register"
	case *ast.Ident:
		return f.Name == "register"
	}
	return false
}

func stringLiteral(expr ast.Expr) (string, bool) {
	lit, ok := expr.(*ast.BasicLit)
	if !ok || lit.Kind != token.STRING {
		return "", false
	}
	value, err := strconv.Unquote(lit.Value)
	return value, err == nil
}

func walkFiles(root, ext string, visit func(string) error) error {
	return filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() || filepath.Ext(path) != ext {
			return nil
		}
		return visit(path)
	})
}
