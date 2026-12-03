# {{ .Title }}

> {{ .Description }}

Source: {{ .Permalink }}

{{ range sort .Pages "Title" }}{{ $d := partial "company/data.html" .Params.company_slug }}- [{{ .Title }}]({{ .Permalink }}): {{ len $d.products }} listed {{ if eq (len $d.products) 1 }}product{{ else }}products{{ end }}, {{ len $d.changes }} company {{ if eq (len $d.changes) 1 }}change{{ else }}changes{{ end }}{{ if ne (.Params.status | default "active") "active" }} ({{ partial "company/status.html" .Params.status | lower }}){{ end }}
{{ end }}
