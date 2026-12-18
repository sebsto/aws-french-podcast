import io
import json
from datetime import datetime, timezone, timedelta

import handler


class FakeS3:
    def __init__(self, files):
        self.files = files

    def get_paginator(self, _):
        outer = self

        class P:
            def paginate(self, Bucket, Prefix):
                yield {'Contents': [{'Key': k} for k in outer.files if k.startswith(Prefix)]}
        return P()

    def get_object(self, Bucket, Key):
        if Key not in self.files:
            raise KeyError(Key)
        return {'Body': io.BytesIO(json.dumps(self.files[Key]).encode())}


def test_daily_episode_downloads_sum_to_daily_downloads(monkeypatch):
    today = datetime.now(timezone.utc)
    files = {'analytics-state/episode-titles.json': {'380': 'T380', '379': 'T379', '100': 'T100', '1': 'unused'}}
    for i in range(40):
        d = (today - timedelta(days=i)).strftime('%Y-%m-%d')
        eps = {'380': 3 + i % 4, '379': 2, '100': i % 3}
        eps = {k: v for k, v in eps.items() if v}
        files[f"analytics-state/daily/{d[:4]}/{d}.json"] = {
            'date': d, 'downloads': sum(eps.values()), 'listeners': 1,
            'episodes': eps, 'countries': {'FR': sum(eps.values())},
        }
    monkeypatch.setattr(handler, '_s3', FakeS3(files))
    out = handler.compute_analytics_json()

    assert out['dailyDownloads'], 'existing field must remain'
    assert [d['date'] for d in out['dailyEpisodeDownloads']] == [d['date'] for d in out['dailyDownloads']]
    for tot, per in zip(out['dailyDownloads'], out['dailyEpisodeDownloads']):
        assert sum(per['episodes'].values()) == tot['downloads']
    seen = {ep for day in out['dailyEpisodeDownloads'] for ep in day['episodes']}
    assert seen and seen <= set(out['episodeTitles'])
    assert set(out['episodeTitles']) == seen
    assert out['episodeTitles']['380'] == 'T380'
    print(json.dumps(out['dailyEpisodeDownloads'][:2]), len(json.dumps(out['dailyEpisodeDownloads'])))
