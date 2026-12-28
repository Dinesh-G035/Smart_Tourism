"""The road lines on the trip map. No real request is made here."""
import pytest

import roads
from test_api import T, api                       # noqa: F401

A, B, C = (11.66, 78.15), (11.41, 76.70), (11.01, 76.96)


@pytest.fixture
def service(monkeypatch):
    calls = []

    def fetch(points):
        calls.append(points)
        return [[[a[1], a[0]], [77.5, 11.5], [b[1], b[0]]] for a, b in zip(points, points[1:])]
    monkeypatch.setenv("ROADS", "on"); monkeypatch.setattr(roads, "fetch", fetch); monkeypatch.setattr(roads, "_rest", {"until": 0, "last": 0})
    return calls


def test_a_known_line_is_decoded_and_thinned():
    assert roads.decode("_p~iF~ps|U_ulLnnqC_mqNvxq`@") == [(38.5, -120.2), (40.7, -120.95), (43.252, -126.453)]
    line = [(0, 0), (0.00001, 1), (0, 2), (1, 2)]
    assert roads.thin(line) == [(0, 0), (0, 2), (1, 2)]


def test_each_road_is_asked_for_once(api, service):
    assert len(roads.legs(api.db, [A, B, C])) == 2 and len(service) == 1
    assert all(roads.legs(api.db, [B, C])) and len(service) == 1            # kept from the first time


def test_after_a_failure_the_service_is_left_alone(api, service, monkeypatch):
    def broken(points):
        service.append(points); raise OSError("no answer")
    monkeypatch.setattr(roads, "fetch", broken)
    assert roads.legs(api.db, [A, C]) == [None] and roads.legs(api.db, [A, C]) == [None] and len(service) == 1


def test_only_places_we_know_can_be_asked(api):
    r = api.post("/api/planner/roads", json={"from": "Madurai", "stops": [1, 2]})
    assert r.status_code == 200 and r.json["legs"] == [None] * 3 and len(r.json["home"]) == 2
    assert api.post("/api/planner/roads", json={"from": "Paris", "stops": [1]}).status_code == 400
    assert api.post("/api/planner/roads", json={"from": "Madurai", "stops": []}).status_code == 400
