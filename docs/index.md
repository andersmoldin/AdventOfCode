---
layout: default
title: Alla år
---
# Advent of Code

Lösningar i C#, en visualisering per löst dag och en kort reflektion om vad uppgiften lärde ut.

{% assign years = site.pages | where: "layout", "year" | sort: "year" | reverse %}
<ul class="years">
{% for year in years %}
  <li><a href="{{ year.url | relative_url }}">{{ year.year }}</a></li>
{% endfor %}
</ul>
