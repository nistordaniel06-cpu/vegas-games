# r37.18 pictures of the Promotions page and new scenes of roulette, blackjack and the wheel show (own Canva art): python3 tools/art/scenes6.py <folder with q1..q8.png>
import sys; from PIL import Image
s = sys.argv[1]; A = 'demo-app/assets/'
for i, n in enumerate(['daily', 'weekly', 'wheel', 'missions', 'album'], 1): Image.open(f'{s}/q{i}.png').convert('RGB').resize((900, 450), Image.LANCZOS).save(f'{A}ui/promo-{n}.webp', quality=80)
for i, n in enumerate(['rl-scene', 'bj-scene', 'wh-scene'], 6): Image.open(f'{s}/q{i}.png').convert('RGB').resize((810, 1440), Image.LANCZOS).save(f'{A}tables/{n}.webp', quality=78)
