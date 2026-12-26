/** Nhãn màu. tone: green | amber | red | gray | blue | purple. */
export default function Badge({ tone = 'gray', children, title }) {
  return <span className={`badge badge-${tone}`} title={title}>{children}</span>;
}
