{{ $p := .Params }}{{ $d := partial "company/data.html" $p.company_slug }}# {{ .Title }}

- Status: {{ partial "company/status.html" $p.status }}
{{- with $p.headquarters }}
- Headquarters: {{ delimit . ", " }}
{{- end }}
{{- with $p.website }}
- Website: {{ . }}
{{- end }}
{{- with $d.parent }}
- Parent: [{{ .Title }}]({{ .Permalink }})
{{- end }}
{{ range $p.notes }}
{{ . }}
{{ end }}
{{ with $d.products }}
## Products

{{ range . }}- [{{ .Params.name }}]({{ .Permalink }}){{ if .Params.discontinued }} (discontinued){{ end }}: {{ .Params.description }}
{{ end }}{{ end }}
{{ with $d.subsidiaries }}
## Subsidiaries

{{ range sort . "Title" }}- [{{ .Title }}]({{ .Permalink }})
{{ end }}{{ end }}
{{ with $d.changes }}
## Company changes

{{ range . }}{{ $l := partial "change/labels.html" .Params }}- {{ .Params.change_date }}, {{ $l.type }}: [{{ .Title }}]({{ .Permalink }})
{{ end }}{{ end }}
Page: {{ .Permalink }}
