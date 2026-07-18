# Firebase Rules for Us+ Beta

## Firebase Storage Rules
Firebase Console → Storage → Rules

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if true;
    }
  }
}
```

## Firestore Rules
Firebase Console → Firestore Database → Rules

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

The `match /{document=**}` wildcard covers subcollections including
`couples/{coupleId}/partners/{userId}` and `couples/{coupleId}/calendarEvents/{id}`.

These are open rules for beta. Tighten before public release.
