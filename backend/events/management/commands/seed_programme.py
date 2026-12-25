"""A local demonstration programme. These are fictional events."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from events.models import PROGRAMME_ROOMS, Category, Event

# Each row describes one performance. Its stable key keeps repeated imports safe.
PROGRAMME = [
    (
        "wankhede",
        "Ajay–Atul Live",
        "Music & Concerts",
        "Wankhede Stadium, Mumbai",
        2499,
        24000,
        "Wankhede Stadium lit for a concert in the round",
        "An evening of Marathi and Hindi film music under the floodlights. A circular stage brings Ajay–Atul’s scores to the centre of the stadium. Explore both tiers, pick a block and check the view from your seat. This is a demonstration event with illustrative dates, prices and seating. No real concert tickets are issued.",
    ),
    (
        "violin",
        "Midnight Symphony",
        "Music & Concerts",
        "Royal Opera House, Mumbai",
        2499,
        240,
        "A violinist in golden stage light",
        "A single violin opens the evening with a nocturne. As the lights fall, the chamber orchestra joins for a programme of romantic concertos, film scores and a new arrangement of Vivaldi’s Winter.",
    ),
    (
        "jazzclub",
        "Jazz After Hours",
        "Nightlife",
        "The Blue Room, Pune",
        1699,
        56,
        "A saxophonist in an intimate jazz club",
        "Take a seat close to the band for two sets of modern jazz. A tenor saxophone leads the quartet through late-night standards before the musicians open the floor for requests.",
    ),
    (
        "dance",
        "Swan Lake",
        "Art & Culture",
        "Lotus Theatre, Bengaluru",
        1999,
        152,
        "A dancer leaping through blue stage light",
        "A contemporary ballet company retells the story of Odette and her enchanted lake. A live string ensemble accompanies the dancers through two acts of Tchaikovsky’s score.",
    ),
    (
        "live",
        "Velvet Sound Festival",
        "Festivals",
        "Bayfront Arena, Mumbai",
        1499,
        500,
        "Concert lights above a crowd at dusk",
        "Spend the evening by the water with three indie bands and a closing electronic set. Explore the local food stalls between sets. The open-air stage opens at sunset.",
    ),
    (
        "dinner",
        "The Courtyard Table",
        "Food & Dining",
        "Amber Haveli, Jaipur",
        3499,
        18,
        "A candlelit table in a palace courtyard",
        "Share a five-course tasting menu under the courtyard lights. The chef introduces each course with a story about the growers and spice markets of Rajasthan. A vegetarian menu is available.",
    ),
    (
        "gallery",
        "Forms of Light",
        "Art & Culture",
        "Kala Gallery, Delhi",
        699,
        40,
        "Visitors looking at a contemporary installation",
        "An after-hours walk through an exhibition of monumental sculpture and abstract painting. Join the curator for a conversation on how the works change as the sun goes down.",
    ),
    (
        "clay",
        "Clay & Conversation",
        "Workshops",
        "Studio Earth, Pune",
        1200,
        12,
        "An artist shaping clay on a wheel",
        "Learn how to centre clay on a wheel, pull the walls of a bowl and finish its rim. The studio supplies clay, tools and firing. Beginners are welcome.",
    ),
    (
        "comic",
        "The Comedy Edit",
        "Comedy Shows",
        "The Listening Room, Mumbai",
        799,
        0,
        "A microphone in front of velvet curtains",
        "Four stand-up comics test new material in a small theatre. Expect an opening set, two short performances and a headline act. This show is in English and Hindi.",
    ),
    (
        "summit",
        "Design Assembly",
        "Business",
        "Forum Hall, Bengaluru",
        1899,
        180,
        "A speaker at an architectural design conference",
        "Architects and industrial designers share the stories behind recent public projects. A moderated discussion and audience questions follow the short presentations.",
    ),
    (
        "orchestra",
        "The Winter Concerto",
        "Music & Concerts",
        "Grand Hall, Delhi",
        2200,
        110,
        "A conductor leading an orchestra",
        "Hear the orchestra perform a selection of winter concertos beneath the lights of the Grand Hall. A short introduction from the conductor opens each half.",
    ),
    (
        "ballet",
        "In Motion",
        "Art & Culture",
        "Lotus Theatre, Bengaluru",
        1399,
        66,
        "A dancer in front of red velvet curtains",
        "An evening of new choreography for soloists and small ensembles. After the final piece, the dancers return to the stage for an informal conversation with the audience.",
    ),
    (
        "jazz",
        "Sunday Sessions",
        "Music & Concerts",
        "The Blue Room, Pune",
        999,
        32,
        "A jazz musician holding a saxophone",
        "A small acoustic ensemble revisits familiar melodies in a relaxed listening session. The musicians share how they arrange each tune and invite questions between songs.",
    ),
]


class Command(BaseCommand):
    help = "Add the fictional ÉVENTRA catalogue once, preserving staff edits."

    @transaction.atomic
    def handle(self, *args, **options):
        zone = ZoneInfo("Asia/Kolkata")
        first = timezone.localdate(timezone=zone) + timedelta(days=12)
        created = 0
        for i, (key, title, name, venue, price, seats, alt, story) in enumerate(PROGRAMME):
            if Event.objects.filter(demo_key=key).exists():
                continue
            category, _ = Category.objects.get_or_create(name__iexact=name, defaults={"name": name})
            start = datetime.combine(
                first + timedelta(days=-10 if i == 0 else (i - 1) * 3),
                datetime.min.time(),
                tzinfo=zone,
            )
            Event.objects.create(
                demo_key=key,
                venue_template=PROGRAMME_ROOMS[key],
                title=title,
                venue=venue,
                category=category,
                price=price,
                capacity=seats,
                description=story,
                image_url=f"/programme/{key}.jpg",
                image_alt=alt,
                active=True,
                featured=i < 3,
                starts_at=start.replace(hour=19 + (i + 1) % 2, minute=30),
                guidelines="Doors open 30 minutes before the start.\nBring a photo ID.\nPlease keep phones silent during the programme.",
            )
            created += 1
        self.stdout.write(f"Added {created} sample events.")
