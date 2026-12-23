import { getApiKeysByUserId } from '@/features/account/actions.mjs';
import { GenerateApiKeyForm, DeleteApiKeyForm } from '@/features/account/ApiForm';
import Card, { CardBody, CardRow } from '@/shared/components/Card';
import { timeSince } from '@/shared/utils/time.mjs';

const MAX_KEYS = 5;

/** @param {{ userId: string }} props - The signed-in user. */
export default async function ApiDashboard({ userId }) {
    const { data, errors } = await getApiKeysByUserId(userId);
    if (errors || !data)
        return (
            <p role="alert" className="text-danger">
                Could not load API keys. Please refresh the page.
            </p>
        );

    const keys = data.toSorted((a, b) => b.createdAt - a.createdAt);
    return (
        <Card title="Your keys" aside={`${keys.length} of ${MAX_KEYS}`}>
            <CardBody>
                <GenerateApiKeyForm
                    userId={userId}
                    keyIds={keys.map(({ id }) => id)}
                    isFull={keys.length >= MAX_KEYS}
                />
            </CardBody>
            {keys.length === 0 && <CardRow label="No keys yet." />}
            {keys.map((key) => (
                <CardRow
                    key={key.id}
                    label={key.description}
                    hint={
                        <>
                            <span className="font-mono">****{key.visible}</span>
                            {key.lastUsedAt ?
                                ` · Used ${timeSince(key.lastUsedAt)}`
                            :   ' · Never used'}
                            {` · Created ${timeSince(key.createdAt)}`}
                            {!key.enabled && (
                                <span className="text-warning"> · Disabled</span>
                            )}
                        </>
                    }
                >
                    <DeleteApiKeyForm
                        userId={userId}
                        apikeyId={key.id}
                        name={key.description}
                    />
                </CardRow>
            ))}
        </Card>
    );
}
