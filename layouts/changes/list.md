# {{ .Title }}

> {{ .Description }}

Source: {{ .Permalink }}

{{ range (sort .Pages "Date" "desc") }}{{ $l := partial "change/labels.html" .Params }}## {{ .Params.change_date }}: {{ .Title }}

{{ $l.type }}{{ with $l.price }} · {{ . }}{{ end }}

{{ .Params.summary }}

Sources: {{ range $i, $s := .Params.sources }}{{ if $i }}, {{ end }}[{{ $s.publisher | default "source" }}]({{ $s.url }}){{ end }}

{{ end }}
