from plek.places import Place, dedupe, phone_digits


def test_phone_digits_ignores_formatting_and_country_code():
    assert phone_digits("+1 (602) 555-0101") == "6025550101"
    assert phone_digits("602.555.0101") == "6025550101"
    assert phone_digits(None) == ""


def test_dedupe_by_google_place_id_keeps_first():
    first = Place(name="Sunrise Dental", source="a", google_place_id="X")
    again = Place(name="Sunrise Family Dental", source="b", google_place_id="X")
    assert dedupe([first, again]) == [first]


def test_dedupe_by_name_and_phone_when_no_place_id():
    a = Place(name="Smile Dental, LLC", source="a", phone="+1 602-555-0101")
    b = Place(name="smile dental llc", source="b", phone="(602) 555-0101")
    c = Place(name="Smile Dental, LLC", source="c", phone="602-555-9999")  # other location
    assert dedupe([a, b, c]) == [a, c]
