"""Asks for your secrets (hidden while typing) and writes the two connection lines into .env."""
import re
from getpass import getpass
from pathlib import Path
from urllib.parse import quote

env = Path('.env')
text = env.read_text()

def put(text, name, value):
    line = f'{name}={value}'
    pattern = re.compile(rf'^{name}=.*$', re.M)
    return pattern.sub(lambda _: line, text) if pattern.search(text) else f'{text.rstrip()}\n{line}\n'

password = getpass('MongoDB database password (nothing shows as you paste), then Enter: ').strip()
if password:
    text = put(text, 'MONGODB_URI', f'mongodb+srv://infrashyom_db_user:{quote(password, safe="")}@sportsbuzz.3vobs5i.mongodb.net/')

key = input('Cloudinary API key [press Enter for 898343477573146]: ').strip() or '898343477573146'
secret = getpass('Cloudinary API secret, then Enter: ').strip()
if secret:
    text = put(text, 'CLOUDINARY_URL', f'cloudinary://{key}:{secret}@lcqr0fob')

env.write_text(text)
print('Saved to .env')
