{{ $p := .Params }}{{ $l := partial "change/labels.html" $p }}# {{ .Title }}

- Date: {{ $p.change_date }}
{{- with $p.announced }}
- Announced: {{ . }}
{{- end }}
- Type: {{ $l.type }}
- Company: {{ with site.GetPage (printf "/companies/%s" $p.company) }}[{{ .Title }}]({{ .Permalink }}){{ else }}{{ $p.company }}{{ end }}
{{- with $p.acquirer }}
- New owner: {{ with site.GetPage (printf "/companies/%s" .) }}[{{ .Title }}]({{ .Permalink }}){{ end }}
{{- end }}
{{- with $l.price }}
- Price: {{ . }}
{{- end }}
- Outcome: {{ if and (eq $p.outcome "merged_into") $p.merged_into }}Merged into {{ with site.GetPage (printf "/products/%s" $p.merged_into) }}[{{ .Params.name }}]({{ .Permalink }}){{ end }}{{ else if and (eq $p.outcome "renamed") $p.renamed_to }}Renamed to {{ $p.renamed_to }}{{ else }}{{ $l.outcome }}{{ end }}
{{- with $p.products }}
- Products: {{ range $i, $s := . }}{{ if $i }}, {{ end }}{{ with site.GetPage (printf "/products/%s" $s) }}[{{ .Params.name }}]({{ .Permalink }}){{ end }}{{ end }}
{{- end }}

{{ $p.summary }}

## Sources

{{ range $p.sources }}- [{{ .title | default .url }}]({{ .url }}){{ with .publisher }} ({{ . }}){{ end }}
{{ end }}
Page: {{ .Permalink }}
