import unittest
import shop_executor as shop
import queue_executor as queue

class U4MathBoundary(unittest.TestCase):
    def test_negative_fictional_price_rejected(self):
        p=shop.correct_program()
        p[1]["price"]=-10
        p[-1]["value"]=15
        with self.assertRaises(shop.ShopError):
            shop.run_program(p)
    def test_negative_fictional_service_rejected(self):
        p=queue.correct_program()
        p[1]["service"]=-2
        for b in p:
            if b["type"]=="wait" and b["name"]!="A": b["minutes"]-=4
        with self.assertRaises(queue.QueueError):
            queue.run_program(p)
