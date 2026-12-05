# Lumi Studio 1.47.2

- Fixed: portraits for characters made in Paige failed with "Could not reach NovelAI (cors_proxy permission not granted)". When LumiCast hands Lumi Studio a new character, Lumiverse runs that hand-off with only the permissions both extensions agreed on, and anything it starts keeps that limit, even the portrait queued afterward. Portraits and the story name check now run on their own, with Lumi Studio's full permissions.
